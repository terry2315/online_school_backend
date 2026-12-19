import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { getRequiredLegalDocumentsService } from '../../../../services/legal/documents/getRequiredLegalDocuments.service.js';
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
            content: 'Contenido exclusivo para pruebas de obligatoriedad documental.'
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

        // Verify historical test data isolation
        const candidates = await legalDocumentRepository.findEffectivenessCandidates({ session });
        const historicalCandidates = candidates.filter(document =>
            document.publishedAt <= REFERENCE_DATE &&
            document.effectiveAt <= REFERENCE_DATE
        );

        assert.equal(historicalCandidates.length, 0,
            'Existen documentos históricos que pueden interferir con las pruebas.');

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

// Retrieve required documents
const getRequired = async (session, context = CONTEXTS.REGISTRATION, referenceDate = REFERENCE_DATE) => {
    return getRequiredLegalDocumentsService(context, { session, referenceDate });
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

// Assert mandatory document availability error
const assertUnavailable = async (
    operation,
    context = CONTEXTS.REGISTRATION,
    missingTypes = [TYPES.TERMS_AND_CONDITIONS]
) => {
    await assert.rejects(operation, error => {
        assert.equal(error.name, 'AppError');
        assert.equal(error.code, 'LEGAL_DOCUMENT_NOT_AVAILABLE');
        assert.equal(error.statusCode, 503);
        assert.equal(error.isOperational, true);
        assert.deepEqual(error.details, { context, missingTypes });
        return true;
    });
};

// Integration tests
describe('GRLDS — GetRequiredLegalDocuments service integration', { concurrency: false }, () => {
    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([LegalDocument]);
    });

    after(async () => {
        await disconnectTestDatabase();
    });

    test('GRLDS-01 — Retrieves mandatory effective terms and conditions', async () => {
        await withTestTransaction(async session => {
            const terms = await createPublished(session);
            const documents = await getRequired(session);

            assert.equal(documents.length, 1);
            assertSelectedDocument(documents, terms);
            assert.equal(documents[0].requiresAcceptance, true);
            assert.equal(documents[0].status, STATUS.PUBLISHED);
        });
    });

    test('GRLDS-02 — Excludes informational legal documents', async () => {
        await withTestTransaction(async session => {
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: false
            });

            const documents = await getRequired(session);

            assert.equal(documents.length, 1);
            assertSelectedDocument(documents, terms);
            assert.equal(containsDocument(documents, privacy), false);
        });
    });

    test('GRLDS-03 — Includes additional mandatory legal documents', async () => {
        await withTestTransaction(async session => {
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: true,
                requiresReacceptance: true
            });

            const documents = await getRequired(session);

            assert.equal(documents.length, 2);
            assertSelectedDocument(documents, terms);
            assertSelectedDocument(documents, privacy);
            assert.ok(documents.every(document => document.requiresAcceptance === true));
        });
    });

    test('GRLDS-04 — Rejects unavailable mandatory terms and conditions', async () => {
        await withTestTransaction(async session => {
            await createDraft(session);

            await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: true
            });

            await assertUnavailable(() => getRequired(session));
        });
    });

    test('GRLDS-05 — Rejects archived mandatory terms without replacement', async () => {
        await withTestTransaction(async session => {
            await createPublished(session);

            const current = await createPublished(session, {}, {
                effectiveAt: new Date('2000-12-01T12:00:00.000Z')
            });

            await archiveDocument(
                current, session,
                new Date('2000-12-10T12:00:00.000Z')
            );

            await assertUnavailable(() => getRequired(session));
        });
    });

    test('GRLDS-06 — Rejects exclusively future mandatory terms', async () => {
        await withTestTransaction(async session => {
            await createPublished(session, {}, {
                effectiveAt: new Date('2001-01-01T12:00:00.000Z')
            });

            await assertUnavailable(() => getRequired(session));
        });
    });

    test('GRLDS-07 — Rejects terms configured as informational', async () => {
        await withTestTransaction(async session => {
            await createPublished(session, {
                requiresAcceptance: false
            });

            await assertUnavailable(() => getRequired(session));
        });
    });

    test('GRLDS-08 — Rejects mandatory terms outside registration context', async () => {
        await withTestTransaction(async session => {
            await createPublished(session);

            await createPublished(session, {
                applicableContexts: [CONTEXTS.ACCOUNT_ACCESS]
            }, {
                effectiveAt: new Date('2000-12-01T12:00:00.000Z')
            });

            await assertUnavailable(() => getRequired(session));
        });
    });

    test('GRLDS-09 — Allows contexts without mandatory documents', async () => {
        await withTestTransaction(async session => {
            await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: false,
                applicableContexts: [CONTEXTS.COMMUNITY]
            });

            const documents = await getRequired(session, CONTEXTS.COMMUNITY);

            assert.deepEqual(documents, []);
        });
    });

    test('GRLDS-10 — Rejects invalid contexts before repository access', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');

        const invalidContexts = [
            undefined, null, '', 'INVALID_CONTEXT', 'registration',
            ' REGISTRATION ', 123, true, {}, [], { $ne: null },
            '__proto__', 'constructor', 'prototype'
        ];

        for (const context of invalidContexts) {
            await assert.rejects(
                () => getRequiredLegalDocumentsService(context),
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

    test('GRLDS-11 — Propagates sessions and preserves transaction isolation', async (t) => {
        let documentId;

        await withTestTransaction(async session => {
            const terms = await createPublished(session);
            documentId = terms._id;

            const findSpy = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');
            const documents = await getRequired(session);

            assertSelectedDocument(documents, terms);
            assert.equal(findSpy.mock.callCount(), 1);
            assert.equal(findSpy.mock.calls[0].arguments[0].session, session);

            const outsideTransaction = await legalDocumentRepository.findById(documentId);
            assert.equal(outsideTransaction, null);
        });

        const afterRollback = await legalDocumentRepository.findById(documentId);
        assert.equal(afterRollback, null);
    });

    test('GRLDS-12 — Propagates unexpected repository errors', async (t) => {
        const persistenceError = new Error('Simulated required document query failure');

        const findMock = t.mock.method(
            legalDocumentRepository, 'findEffectivenessCandidates',
            async () => { throw persistenceError; }
        );

        await assert.rejects(
            () => getRequiredLegalDocumentsService(CONTEXTS.REGISTRATION),
            error => error === persistenceError
        );

        assert.equal(findMock.mock.callCount(), 1);
    });

    test('GRLDS-13 — Includes mandatory documents in contexts without static requirements', async () => {
        await withTestTransaction(async session => {
            const guidelines = await createPublished(session, {
                type: TYPES.COMMUNITY_GUIDELINES,
                applicableContexts: [CONTEXTS.COMMUNITY]
            });

            const documents = await getRequired(session, CONTEXTS.COMMUNITY);

            assert.equal(documents.length, 1);
            assertSelectedDocument(documents, guidelines);
        });
    });

    test('GRLDS-14 — Selects only the current effective version', async () => {
        await withTestTransaction(async session => {
            const previous = await createPublished(session);

            const current = await createPublished(session, {}, {
                effectiveAt: new Date('2000-12-01T12:00:00.000Z')
            });

            const future = await createPublished(session, {}, {
                effectiveAt: new Date('2001-01-01T12:00:00.000Z')
            });

            const documents = await getRequired(session);

            assert.equal(documents.length, 1);
            assertSelectedDocument(documents, current);
            assert.equal(containsDocument(documents, previous), false);
            assert.equal(containsDocument(documents, future), false);
        });
    });

    test('GRLDS-15 — Rejects invalid reference dates before repository access', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');

        const invalidDates = [
            null, '', '2000-12-15', 123, {}, [], new Date(NaN)
        ];

        for (const referenceDate of invalidDates) {
            await assert.rejects(
                () => getRequiredLegalDocumentsService(CONTEXTS.REGISTRATION, { referenceDate }),
                { name: 'TypeError', message: 'La fecha de referencia no es válida.' }
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
    });

    test('GRLDS-16 — Preserves deterministic document type order', async () => {
        await withTestTransaction(async session => {
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY
            });

            const cookies = await createPublished(session, {
                type: TYPES.COOKIE_POLICY
            });

            const documents = await getRequired(session);

            const types = documents.map(document => document.type);
            const expectedTypes = [
                TYPES.TERMS_AND_CONDITIONS,
                TYPES.PRIVACY_POLICY,
                TYPES.COOKIE_POLICY
            ].sort((first, second) => first.localeCompare(second));

            assert.equal(documents.length, 3);
            assertSelectedDocument(documents, terms);
            assertSelectedDocument(documents, privacy);
            assertSelectedDocument(documents, cookies);
            assert.deepEqual(types, expectedTypes);
        });
    });
});