import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { Types } from 'mongoose';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { createLegalDocumentService } from '../../../../services/legal/documents/createLegalDocument.service.js';
import { updateLegalDocumentService } from '../../../../services/legal/documents/updateLegalDocument.service.js';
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
                title: 'Documento legal original',
                content: 'Contenido original exclusivo para testing.'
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

const publishDocument = async (document) => legalDocumentRepository.publish(
    document._id, createPublicationData(), { expectedRevision: document.revision }
);

// Assert operational errors
const expectOperationalError = async (operation, code, statusCode) => {
    await assert.rejects(operation, error => {
        assert.equal(error.name, 'AppError');
        assert.equal(error.isOperational, true);
        assert.equal(error.code, code);
        assert.equal(error.statusCode, statusCode);
        return true;
    });
};

// Integration tests
describe('ULDS — UpdateLegalDocument service integration', { concurrency: false }, () => {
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

    test('ULDS-01 — Updates and persists a normalized legal draft', async () => {
        const document = await createDraft();

        const updateData = {
            translations: {
                ES: {
                    title: '  Documento actualizado  ',
                    content: '  Nuevo contenido legal.  '
                },
                EN: {
                    title: 'Updated legal document',
                    content: 'New legal content.'
                }
            },
            defaultLanguage: 'EN',
            requiresReacceptance: true
        };

        const updated = await updateLegalDocumentService(document._id.toString(), updateData, 0);
        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(updated._id.toString(), document._id.toString());
        assert.equal(updated.revision, 1);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.version, document.version);
        assert.equal(persisted.type, document.type);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.defaultLanguage, 'en');
        assert.equal(persisted.translations.get('es').title, 'Documento actualizado');
        assert.equal(persisted.translations.get('es').content, 'Nuevo contenido legal.');
        assert.equal(persisted.translations.get('en').title, 'Updated legal document');
        assert.equal(persisted.requiresAcceptance, true);
        assert.equal(persisted.requiresReacceptance, true);
        assert.deepEqual([...persisted.applicableContexts], [LEGAL_CONTEXTS.REGISTRATION]);
        await persisted.validate();
    });

    test('ULDS-02 — Rejects invalid identifiers before accessing repository', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findById');
        const updateSpy = t.mock.method(legalDocumentRepository, 'updateDraft');

        const invalidIds = [
            undefined, null, '', 'invalid-id', 'a'.repeat(23),
            'z'.repeat(24), 123, {}, [], { $ne: null }
        ];

        for (const id of invalidIds) {
            await expectOperationalError(
                () => updateLegalDocumentService(id, { requiresAcceptance: false }, 0),
                'INVALID_ID', 400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(updateSpy.mock.callCount(), 0);
    });

    test('ULDS-03 — Requires a valid expected revision', async (t) => {
        const id = new Types.ObjectId().toString();
        const findSpy = t.mock.method(legalDocumentRepository, 'findById');
        const updateSpy = t.mock.method(legalDocumentRepository, 'updateDraft');

        const invalidRevisions = [
            undefined, null, -1, 1.5, '0', true, NaN,
            Infinity, Number.MAX_SAFE_INTEGER + 1, {}, []
        ];

        for (const revision of invalidRevisions) {
            await expectOperationalError(
                () => updateLegalDocumentService(id, { requiresAcceptance: false }, revision),
                'INVALID_LEGAL_DOCUMENT_REVISION', 400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(updateSpy.mock.callCount(), 0);
    });

    test('ULDS-04 — Rejects nonexistent legal documents', async (t) => {
        const id = new Types.ObjectId().toString();
        const updateSpy = t.mock.method(legalDocumentRepository, 'updateDraft');

        await expectOperationalError(
            () => updateLegalDocumentService(id, { requiresAcceptance: false }, 0),
            'LEGAL_DOCUMENT_NOT_FOUND', 404
        );

        assert.equal(updateSpy.mock.callCount(), 0);
    });

    test('ULDS-05 — Prevents modification of published and archived documents', async (t) => {
        const document = await createDraft();
        const published = await publishDocument(document);
        const updateSpy = t.mock.method(legalDocumentRepository, 'updateDraft');

        await expectOperationalError(
            () => updateLegalDocumentService(
                published._id.toString(), { requiresAcceptance: false }, published.revision
            ),
            'LEGAL_DOCUMENT_IMMUTABLE', 409
        );

        const archived = await legalDocumentRepository.archive(
            published._id, new Date(), { expectedRevision: published.revision }
        );

        await expectOperationalError(
            () => updateLegalDocumentService(
                archived._id.toString(), { requiresAcceptance: false }, archived.revision
            ),
            'LEGAL_DOCUMENT_IMMUTABLE', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(updateSpy.mock.callCount(), 0);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.revision, 2);
        assert.equal(persisted.requiresAcceptance, true);
    });

    test('ULDS-06 — Rejects outdated revisions before attempting updates', async (t) => {
        const document = await createDraft();

        await updateLegalDocumentService(
            document._id.toString(), { requiresReacceptance: true }, 0
        );

        const updateSpy = t.mock.method(legalDocumentRepository, 'updateDraft');

        await expectOperationalError(
            () => updateLegalDocumentService(
                document._id.toString(), { requiresReacceptance: false }, 0
            ),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(updateSpy.mock.callCount(), 0);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresReacceptance, true);
    });

    test('ULDS-07 — Rejects invalid updates without persisting changes', async (t) => {
        const document = await createDraft();
        const updateSpy = t.mock.method(legalDocumentRepository, 'updateDraft');

        const invalidUpdates = [
            {},
            { revision: 10 },
            { version: '2.0.0' },
            { status: LEGAL_DOCUMENT_STATUS.PUBLISHED },
            { requiresAcceptance: false, requiresReacceptance: true },
            { defaultLanguage: 'en' },
            { applicableContexts: [] }
        ];

        for (const updateData of invalidUpdates) {
            await expectOperationalError(
                () => updateLegalDocumentService(document._id.toString(), updateData, 0),
                'INVALID_LEGAL_DOCUMENT_DATA', 400
            );
        }

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(updateSpy.mock.callCount(), 0);
        assert.equal(persisted.revision, 0);
        assert.equal(persisted.version, document.version);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.requiresAcceptance, true);
        assert.equal(persisted.requiresReacceptance, false);
        assert.equal(persisted.defaultLanguage, 'es');
    });

    test('ULDS-08 — Rejects concurrent changes after service validation', async (t) => {
        const document = await createDraft();
        const originalUpdate = legalDocumentRepository.updateDraft;
        let concurrentWriteExecuted = false;

        const updateMock = t.mock.method(
            legalDocumentRepository, 'updateDraft',
            async (id, updateData, options) => {
                assert.equal(options.expectedRevision, 0);

                if (!concurrentWriteExecuted) {
                    concurrentWriteExecuted = true;
                    await originalUpdate(id, { requiresReacceptance: true }, { expectedRevision: 0 });
                }

                return originalUpdate(id, updateData, options);
            }
        );

        await expectOperationalError(
            () => updateLegalDocumentService(
                document._id.toString(), { requiresAcceptance: false }, 0
            ),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(concurrentWriteExecuted, true);
        assert.equal(updateMock.mock.callCount(), 1);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresAcceptance, true);
        assert.equal(persisted.requiresReacceptance, true);
        await persisted.validate();
    });

    test('ULDS-09 — Detects publication between validation and persistence', async (t) => {
        const document = await createDraft();
        const originalUpdate = legalDocumentRepository.updateDraft;
        let concurrentPublicationExecuted = false;

        t.mock.method(
            legalDocumentRepository, 'updateDraft',
            async (id, updateData, options) => {
                if (!concurrentPublicationExecuted) {
                    concurrentPublicationExecuted = true;
                    await legalDocumentRepository.publish(
                        id, createPublicationData(), { expectedRevision: 0 }
                    );
                }

                return originalUpdate(id, updateData, options);
            }
        );

        await expectOperationalError(
            () => updateLegalDocumentService(
                document._id.toString(), { requiresAcceptance: false }, 0
            ),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(concurrentPublicationExecuted, true);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresAcceptance, true);
        assert.ok(persisted.publishedAt instanceof Date);
    });

    test('ULDS-10 — Propagates unexpected persistence errors', async (t) => {
        const document = await createDraft();
        const persistenceError = new Error('Simulated persistence failure');

        const updateMock = t.mock.method(
            legalDocumentRepository, 'updateDraft',
            async () => { throw persistenceError; }
        );

        await assert.rejects(
            () => updateLegalDocumentService(
                document._id.toString(), { requiresAcceptance: false }, 0
            ),
            error => error === persistenceError
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(updateMock.mock.callCount(), 1);
        assert.equal(persisted.revision, 0);
        assert.equal(persisted.requiresAcceptance, true);
    });
});