import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { getEffectiveLegalDocumentsService } from '../../../../services/legal/documents/getEffectiveLegalDocuments.service.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';
import { connectTestDatabase, disconnectTestDatabase, initializeTestIndexes, assertTestDatabase } from '../../../helpers/testDatabase.js';

// Test configuration
const TYPES = LEGAL_DOCUMENT_TYPES;
const STATUS = LEGAL_DOCUMENT_STATUS;
const CONTEXTS = LEGAL_CONTEXTS;
const REFERENCE_DATE = new Date('2000-12-15T12:00:00.000Z');
const RUN_VERSION = `${Date.now()}.${randomInt(100000, 999999)}`;
let versionSequence = 0;

// Test data factory
const createDocumentData = (overrides = {}) => ({
    type: TYPES.TERMS_AND_CONDITIONS,
    version: `${RUN_VERSION}.${++versionSequence}`,
    status: STATUS.DRAFT,
    translations: {
        es: {
            title: 'Documento legal de testing',
            content: 'Contenido exclusivo para pruebas de vigencia documental.'
        }
    },
    defaultLanguage: 'es',
    requiresAcceptance: true,
    requiresReacceptance: false,
    applicableContexts: [CONTEXTS.REGISTRATION],
    ...overrides
});

// Execute isolated transactional test
const withTestTransaction = async (operation) => {
    assertTestDatabase();
    const session = await mongoose.startSession();

    try {
        session.startTransaction();
        return await operation(session);
    } finally {
        try {
            if (session.inTransaction()) await session.abortTransaction();
        } finally {
            await session.endSession();
        }
    }
};

// Create transactional draft
const createDraft = async (session, overrides = {}) => {
    return legalDocumentRepository.create(createDocumentData(overrides), { session });
};

// Create transactional published document
const createPublished = async (session, overrides = {}, dates = {}) => {
    const document = await createDraft(session, overrides);
    const {
        publishedAt = new Date('2000-11-01T12:00:00.000Z'),
        effectiveAt = publishedAt
    } = dates;

    return legalDocumentRepository.publish(
        document._id, { publishedAt, effectiveAt },
        { session, expectedRevision: document.revision }
    );
};

// Archive transactional document
const archiveDocument = async (document, session, archivedAt) => {
    return legalDocumentRepository.archive(
        document._id, archivedAt,
        { session, expectedRevision: document.revision }
    );
};

// Retrieve effective documents
const getEffective = async (session, context = CONTEXTS.REGISTRATION, referenceDate = REFERENCE_DATE) => {
    return getEffectiveLegalDocumentsService(context, { session, referenceDate });
};

// Compare document identifiers
const containsDocument = (documents, document) => {
    return documents.some(item => item._id.toString() === document._id.toString());
};

// Assert selected document by type
const assertSelectedDocument = (documents, expectedDocument) => {
    const selected = documents.filter(document => document.type === expectedDocument.type);

    assert.equal(selected.length, 1);
    assert.equal(selected[0]._id.toString(), expectedDocument._id.toString());
};

// Integration tests
describe('GELDS — GetEffectiveLegalDocuments service integration', { concurrency: false }, () => {
    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([LegalDocument]);
    });

    after(async () => {
        await disconnectTestDatabase();
    });

    test('GELDS-01 — Retrieves effective documents from MongoDB', async () => {
        await withTestTransaction(async session => {
            const document = await createPublished(session);
            const documents = await getEffective(session);

            assertSelectedDocument(documents, document);

            const selected = documents.find(item => item._id.equals(document._id));

            assert.equal(selected.status, STATUS.PUBLISHED);
            assert.equal(selected.version, document.version);
            assert.equal(selected.translations.get('es').content, document.translations.get('es').content);
        });
    });

    test('GELDS-02 — Selects one effective version per document type', async () => {
        await withTestTransaction(async session => {
            const previous = await createPublished(session);

            const current = await createPublished(session, {}, {
                effectiveAt: new Date('2000-12-01T12:00:00.000Z')
            });

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: false
            });

            const documents = await getEffective(session);

            assertSelectedDocument(documents, current);
            assertSelectedDocument(documents, privacy);
            assert.equal(containsDocument(documents, previous), false);
            assert.equal(new Set(documents.map(document => document.type)).size, documents.length);
        });
    });

    test('GELDS-03 — Excludes drafts and future effective publications', async () => {
        await withTestTransaction(async session => {
            const current = await createPublished(session);
            const draft = await createDraft(session);

            const future = await createPublished(session, {}, {
                effectiveAt: new Date('2001-01-01T12:00:00.000Z')
            });

            const candidates = await legalDocumentRepository.findEffectivenessCandidates({ session });
            const documents = await getEffective(session);

            assert.equal(containsDocument(candidates, draft), false);
            assert.equal(containsDocument(candidates, future), true);
            assert.equal(containsDocument(documents, future), false);
            assert.equal(containsDocument(documents, draft), false);
            assertSelectedDocument(documents, current);
        });
    });

    test('GELDS-04 — Resolves effectiveness before filtering by context', async () => {
        await withTestTransaction(async session => {
            const previous = await createPublished(session);

            const current = await createPublished(session, {
                applicableContexts: [CONTEXTS.ACCOUNT_ACCESS]
            }, {
                effectiveAt: new Date('2000-12-01T12:00:00.000Z')
            });

            const registration = await getEffective(session, CONTEXTS.REGISTRATION);
            const accountAccess = await getEffective(session, CONTEXTS.ACCOUNT_ACCESS);

            assert.equal(registration.some(document => document.type === TYPES.TERMS_AND_CONDITIONS), false);
            assert.equal(containsDocument(registration, previous), false);
            assertSelectedDocument(accountAccess, current);
        });
    });

    test('GELDS-05 — Prevents reactivation of superseded documents', async () => {
        await withTestTransaction(async session => {
            const previous = await createPublished(session);

            const current = await createPublished(session, {}, {
                effectiveAt: new Date('2000-12-01T12:00:00.000Z')
            });

            const archived = await archiveDocument(
                current, session, new Date('2000-12-10T12:00:00.000Z')
            );

            const candidates = await legalDocumentRepository.findEffectivenessCandidates({ session });
            const documents = await getEffective(session);

            assert.equal(archived.status, STATUS.ARCHIVED);
            assert.equal(containsDocument(candidates, archived), true);
            assert.equal(containsDocument(documents, archived), false);
            assert.equal(containsDocument(documents, previous), false);
            assert.equal(documents.some(document => document.type === TYPES.TERMS_AND_CONDITIONS), false);
        });
    });

    test('GELDS-06 — Ignores publications cancelled before effectiveness', async () => {
        await withTestTransaction(async session => {
            const current = await createPublished(session);

            const scheduled = await createPublished(session, {}, {
                effectiveAt: new Date('2000-12-10T12:00:00.000Z')
            });

            const cancelled = await archiveDocument(
                scheduled, session, new Date('2000-12-05T12:00:00.000Z')
            );

            const documents = await getEffective(session);

            assertSelectedDocument(documents, current);
            assert.equal(containsDocument(documents, cancelled), false);
        });
    });

    test('GELDS-07 — Returns mandatory and informational documents', async () => {
        await withTestTransaction(async session => {
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: false
            });

            const documents = await getEffective(session);

            assertSelectedDocument(documents, terms);
            assertSelectedDocument(documents, privacy);
            assert.equal(documents.find(document => document._id.equals(terms._id)).requiresAcceptance, true);
            assert.equal(documents.find(document => document._id.equals(privacy._id)).requiresAcceptance, false);
        });
    });

    test('GELDS-08 — Rejects invalid contexts before repository access', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');

        const invalidContexts = [
            undefined, null, '', 'INVALID_CONTEXT', 'registration',
            ' REGISTRATION ', 123, true, {}, [], { $ne: null }
        ];

        for (const context of invalidContexts) {
            await assert.rejects(
                () => getEffectiveLegalDocumentsService(context),
                error => {
                    assert.equal(error.name, 'AppError');
                    assert.equal(error.code, 'INVALID_LEGAL_CONTEXT');
                    assert.equal(error.statusCode, 400);
                    assert.equal(error.isOperational, true);
                    return true;
                }
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
    });

    test('GELDS-09 — Rejects invalid reference dates before repository access', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');
        const invalidDates = [null, '', '2000-12-15', 123, {}, [], new Date(NaN)];

        for (const referenceDate of invalidDates) {
            await assert.rejects(
                () => getEffectiveLegalDocumentsService(CONTEXTS.REGISTRATION, { referenceDate }),
                { name: 'TypeError', message: 'La fecha de referencia no es válida.' }
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
    });

    test('GELDS-10 — Returns empty results when no candidates exist', async (t) => {
        const findMock = t.mock.method(
            legalDocumentRepository, 'findEffectivenessCandidates', async () => []
        );

        const documents = await getEffectiveLegalDocumentsService(CONTEXTS.REGISTRATION);

        assert.deepEqual(documents, []);
        assert.equal(findMock.mock.callCount(), 1);
    });

    test('GELDS-11 — Propagates MongoDB sessions and preserves transaction isolation', async (t) => {
        let documentId;

        await withTestTransaction(async session => {
            const document = await createPublished(session);
            documentId = document._id;

            const findSpy = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');
            const documents = await getEffective(session);

            assertSelectedDocument(documents, document);
            assert.equal(findSpy.mock.callCount(), 1);
            assert.equal(findSpy.mock.calls[0].arguments[0].session, session);

            const outsideTransaction = await legalDocumentRepository.findById(documentId);
            assert.equal(outsideTransaction, null);
        });

        const afterRollback = await legalDocumentRepository.findById(documentId);
        assert.equal(afterRollback, null);
    });

    test('GELDS-12 — Propagates unexpected repository errors', async (t) => {
        const persistenceError = new Error('Simulated effectiveness query failure');

        const findMock = t.mock.method(
            legalDocumentRepository, 'findEffectivenessCandidates',
            async () => { throw persistenceError; }
        );

        await assert.rejects(
            () => getEffectiveLegalDocumentsService(CONTEXTS.REGISTRATION),
            error => error === persistenceError
        );

        assert.equal(findMock.mock.callCount(), 1);
    });

    test('GELDS-13 — Detects inconsistent persisted document dates', async () => {
        await withTestTransaction(async session => {
            const document = await createPublished(session);

            // Simulate corrupted persisted data without model validation
            await LegalDocument.collection.updateOne(
                { _id: document._id },
                { $unset: { effectiveAt: '' } },
                { session }
            );

            await assert.rejects(
                () => getEffective(session),
                { message: 'El documento legal contiene fechas inválidas.' }
            );
        });
    });

    test('GELDS-14 — Returns documents in deterministic type order', async () => {
        await withTestTransaction(async session => {
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: false
            });

            const cookies = await createPublished(session, {
                type: TYPES.COOKIE_POLICY,
                requiresAcceptance: false
            });

            const documents = await getEffective(session);
            const types = documents.map(document => document.type);
            const sortedTypes = [...types].sort((first, second) => first.localeCompare(second.type ?? second));

            assertSelectedDocument(documents, terms);
            assertSelectedDocument(documents, privacy);
            assertSelectedDocument(documents, cookies);
            assert.deepEqual(types, sortedTypes);
        });
    });
});