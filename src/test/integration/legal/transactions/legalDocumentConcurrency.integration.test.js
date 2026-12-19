import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { createLegalDocumentService } from '../../../../services/legal/documents/createLegalDocument.service.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';
import { connectTestDatabase, disconnectTestDatabase, initializeTestIndexes, assertTestDatabase } from '../../../helpers/testDatabase.js';

// Test configuration
const RUN_VERSION = `${Date.now()}.${randomInt(100000, 999999)}`;
const testVersions = new Set();
let versionSequence = 0;

// Test data factory
const createDocumentData = () => {
    const version = `${RUN_VERSION}.${++versionSequence}`;
    testVersions.add(version);

    return {
        type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
        version,
        translations: {
            es: {
                title: 'Documento legal de testing',
                content: 'Contenido original para pruebas de concurrencia.'
            }
        },
        defaultLanguage: 'es',
        requiresAcceptance: true,
        requiresReacceptance: false,
        applicableContexts: [LEGAL_CONTEXTS.REGISTRATION]
    };
};

const createDraft = async () => createLegalDocumentService(createDocumentData());

const createPublicationData = () => {
    const publishedAt = new Date();
    return { publishedAt, effectiveAt: publishedAt };
};

const createPublishedDocument = async () => {
    const document = await createDraft();
    return legalDocumentRepository.publish(
        document._id, createPublicationData(),
        { expectedRevision: document.revision }
    );
};

// Assert operational error
const expectOperationalError = async (operation, code, statusCode) => {
    await assert.rejects(operation, error => {
        assert.equal(error.name, 'AppError');
        assert.equal(error.isOperational, true);
        assert.equal(error.code, code);
        assert.equal(error.statusCode, statusCode);
        return true;
    });
};

// Assert one successful concurrent write
const expectSingleSuccessfulWrite = (results, { allowNull = false } = {}) => {
    const successful = results.filter(result => result.status === 'fulfilled' && result.value != null);
    const rejected = results.filter(result => result.status === 'rejected');
    const unmatched = results.filter(result => result.status === 'fulfilled' && result.value === null);

    assert.equal(successful.length, 1);
    assert.equal(rejected.length + unmatched.length, results.length - 1);

    if (!allowNull) assert.equal(unmatched.length, 0);

    for (const result of rejected) {
        assert.equal(result.reason.code, 'LEGAL_DOCUMENT_CONFLICT');
        assert.equal(result.reason.statusCode, 409);
        assert.equal(result.reason.isOperational, true);
    }

    return successful[0].value;
};

describe('LDCC — Legal document concurrency control', { concurrency: false }, () => {
    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([LegalDocument]);
    });

    after(async () => {
        try {
            assertTestDatabase();
            await LegalDocument.deleteMany({ version: { $in: [...testVersions] } });
        } finally {
            await disconnectTestDatabase();
        }
    });

    test('LDCC-01 — Initializes document revision at zero', async () => {
        const document = await createDraft();
        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(document.revision, 0);
        assert.equal(persisted.revision, 0);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
    });

    test('LDCC-02 — Updates current revision and increments it', async () => {
        const document = await createDraft();

        const updated = await legalDocumentRepository.updateDraft(
            document._id, { requiresAcceptance: false },
            { expectedRevision: 0 }
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(updated.revision, 1);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresAcceptance, false);
        assert.equal(persisted.version, document.version);
    });

    test('LDCC-03 — Rejects invalid expected revisions', async () => {
        const document = await createDraft();
        const invalidRevisions = [
            null, -1, 1.5, '0', true, NaN, Infinity,
            Number.MAX_SAFE_INTEGER + 1, {}, [], { $ne: 0 }
        ];

        for (const expectedRevision of invalidRevisions) {
            await expectOperationalError(
                () => legalDocumentRepository.updateDraft(
                    document._id, { requiresAcceptance: false }, { expectedRevision }
                ),
                'INVALID_LEGAL_DOCUMENT_REVISION', 400
            );
        }

        const persisted = await legalDocumentRepository.findById(document._id);
        assert.equal(persisted.revision, 0);
        assert.equal(persisted.requiresAcceptance, true);
    });

    test('LDCC-04 — Rejects stale draft updates', async () => {
        const document = await createDraft();

        await legalDocumentRepository.updateDraft(
            document._id, { requiresAcceptance: false },
            { expectedRevision: 0 }
        );

        await expectOperationalError(
            () => legalDocumentRepository.updateDraft(
                document._id, { requiresAcceptance: true },
                { expectedRevision: 0 }
            ),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresAcceptance, false);
    });

    test('LDCC-05 — Prevents incompatible concurrent draft updates', async () => {
        const document = await createDraft();

        const results = await Promise.allSettled([
            legalDocumentRepository.updateDraft(
                document._id, { requiresAcceptance: false },
                { expectedRevision: 0 }
            ),
            legalDocumentRepository.updateDraft(
                document._id, { requiresReacceptance: true },
                { expectedRevision: 0 }
            )
        ]);

        expectSingleSuccessfulWrite(results);

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(persisted.revision, 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);

        assert.ok(
            (persisted.requiresAcceptance === false && persisted.requiresReacceptance === false) ||
            (persisted.requiresAcceptance === true && persisted.requiresReacceptance === true)
        );

        await persisted.validate();
    });

    test('LDCC-06 — Rejects publication using a stale revision', async () => {
        const document = await createDraft();

        await legalDocumentRepository.updateDraft(
            document._id, { requiresAcceptance: false },
            { expectedRevision: 0 }
        );

        await expectOperationalError(
            () => legalDocumentRepository.publish(
                document._id, createPublicationData(),
                { expectedRevision: 0 }
            ),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.publishedAt, undefined);
    });

    test('LDCC-07 — Protects concurrent update and publication', async () => {
        const document = await createDraft();

        const results = await Promise.allSettled([
            legalDocumentRepository.updateDraft(
                document._id, { requiresAcceptance: false },
                { expectedRevision: 0 }
            ),
            legalDocumentRepository.publish(
                document._id, createPublicationData(),
                { expectedRevision: 0 }
            )
        ]);

        const successful = expectSingleSuccessfulWrite(results, { allowNull: true });
        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(persisted.revision, 1);
        assert.equal(persisted.status, successful.status);
        assert.equal(persisted.requiresAcceptance, successful.requiresAcceptance);

        if (persisted.status === LEGAL_DOCUMENT_STATUS.PUBLISHED) {
            assert.equal(persisted.requiresAcceptance, true);
            assert.ok(persisted.publishedAt instanceof Date);
        } else {
            assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
            assert.equal(persisted.requiresAcceptance, false);
            assert.equal(persisted.publishedAt, undefined);
        }

        await persisted.validate();
    });

    test('LDCC-08 — Increments revision during publication and archival', async () => {
        const document = await createDraft();

        const published = await legalDocumentRepository.publish(
            document._id, createPublicationData(),
            { expectedRevision: 0 }
        );

        assert.equal(published.revision, 1);
        assert.equal(published.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);

        const archived = await legalDocumentRepository.archive(
            document._id, new Date(),
            { expectedRevision: 1 }
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(archived.revision, 2);
        assert.equal(persisted.revision, 2);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.version, document.version);
        assert.ok(persisted.archivedAt instanceof Date);
    });

    test('LDCC-09 — Prevents repeated concurrent archival', async () => {
        const document = await createPublishedDocument();

        const results = await Promise.allSettled([
            legalDocumentRepository.archive(
                document._id, new Date(),
                { expectedRevision: 1 }
            ),
            legalDocumentRepository.archive(
                document._id, new Date(),
                { expectedRevision: 1 }
            )
        ]);

        expectSingleSuccessfulWrite(results, { allowNull: true });

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.revision, 2);
    });

    test('LDCC-10 — Rejects unsafe writes on legacy documents', async () => {
        const document = await createDraft();

        // Simulate a document created before revision support
        await LegalDocument.collection.updateOne(
            { _id: document._id },
            { $unset: { revision: '' } }
        );

        await assert.rejects(
            () => legalDocumentRepository.updateDraft(
                document._id, { requiresAcceptance: false },
                { expectedRevision: 0 }
            ),
            { message: 'El documento legal no contiene una revisión válida.' }
        );

        const persisted = await LegalDocument.collection.findOne({ _id: document._id });

        assert.equal(Object.hasOwn(persisted, 'revision'), false);
        assert.equal(persisted.requiresAcceptance, true);
    });

    test('LDCC-11 — Preserves integrity when updating unchanged values', async () => {
        const document = await createDraft();

        const updated = await legalDocumentRepository.updateDraft(
            document._id, { requiresAcceptance: true },
            { expectedRevision: 0 }
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.ok(updated);
        assert.equal(updated.revision, persisted.revision);
        assert.ok(persisted.revision === 0 || persisted.revision === 1);
        assert.equal(persisted.requiresAcceptance, true);
        assert.equal(persisted.requiresReacceptance, false);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
    });

    test('LDCC-12 — Converts a real stale save into an operational conflict', async (t) => {
        const document = await createDraft();
        const originalSave = LegalDocument.prototype.save;

        let concurrentWriteExecuted = false;

        t.mock.method(LegalDocument.prototype, 'save', async function (options) {
            if (!concurrentWriteExecuted && this._id.equals(document._id)) {
                concurrentWriteExecuted = true;

                const concurrentDocument = await LegalDocument.findById(document._id);
                concurrentDocument.requiresReacceptance = true;

                await originalSave.call(concurrentDocument);
            }

            return originalSave.call(this, options);
        });

        await expectOperationalError(
            () => legalDocumentRepository.updateDraft(
                document._id, { requiresAcceptance: false },
                { expectedRevision: 0 }
            ),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(concurrentWriteExecuted, true);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresAcceptance, true);
        assert.equal(persisted.requiresReacceptance, true);

        await persisted.validate();
    });
});