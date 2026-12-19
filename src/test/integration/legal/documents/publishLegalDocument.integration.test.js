import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { Types } from 'mongoose';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { createLegalDocumentService } from '../../../../services/legal/documents/createLegalDocument.service.js';
import { publishLegalDocumentService } from '../../../../services/legal/documents/publishLegalDocument.service.js';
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
                content: 'Contenido original exclusivo para pruebas de publicación.'
            }
        },
        defaultLanguage: 'es',
        requiresAcceptance: true,
        requiresReacceptance: false,
        applicableContexts: [LEGAL_CONTEXTS.REGISTRATION]
    };
};

const createDraft = async () => createLegalDocumentService(createDocumentData());

const publishDocument = async (document, publicationData = {}) =>
    publishLegalDocumentService(document._id.toString(), publicationData, document.revision);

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
describe('PLDS — PublishLegalDocument service integration', { concurrency: false }, () => {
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

    test('PLDS-01 — Publishes a draft with immediate effectiveness', async () => {
        const document = await createDraft();
        const beforePublication = Date.now();

        const published = await publishDocument(document);
        const afterPublication = Date.now();

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(published._id.toString(), document._id.toString());
        assert.equal(published.revision, 1);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persisted.version, document.version);
        assert.equal(persisted.type, document.type);

        assert.ok(persisted.publishedAt instanceof Date);
        assert.ok(persisted.effectiveAt instanceof Date);
        assert.ok(persisted.publishedAt.getTime() >= beforePublication);
        assert.ok(persisted.publishedAt.getTime() <= afterPublication);

        assert.equal(persisted.publishedAt.getTime(), persisted.effectiveAt.getTime());
        assert.equal(persisted.archivedAt, undefined);
        assert.equal(persisted.translations.get('es').content, document.translations.get('es').content);
        assert.equal(persisted.requiresAcceptance, true);
        assert.equal(persisted.requiresReacceptance, false);

        await persisted.validate();
    });

    test('PLDS-02 — Publishes a document with scheduled effectiveness', async () => {
        const document = await createDraft();
        const effectiveAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

        const published = await publishDocument(document, {
            effectiveAt: effectiveAt.toISOString()
        });

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(published.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.effectiveAt.getTime(), effectiveAt.getTime());
        assert.ok(persisted.effectiveAt > persisted.publishedAt);

        const beforeEffectiveness = await LegalDocument.exists({
            _id: document._id,
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            publishedAt: { $lte: new Date(effectiveAt.getTime() - 1) },
            effectiveAt: { $lte: new Date(effectiveAt.getTime() - 1) }
        });

        const atEffectiveness = await LegalDocument.exists({
            _id: document._id,
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            publishedAt: { $lte: effectiveAt },
            effectiveAt: { $lte: effectiveAt }
        });

        assert.equal(beforeEffectiveness, null);
        assert.ok(atEffectiveness);
    });

    test('PLDS-03 — Rejects invalid identifiers before accessing repository', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findById');
        const publishSpy = t.mock.method(legalDocumentRepository, 'publish');

        const invalidIds = [
            undefined, null, '', 'invalid-id', 'a'.repeat(23),
            'z'.repeat(24), 123, {}, [], { $ne: null }
        ];

        for (const id of invalidIds) {
            await expectOperationalError(
                () => publishLegalDocumentService(id, {}, 0),
                'INVALID_ID', 400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(publishSpy.mock.callCount(), 0);
    });

    test('PLDS-04 — Requires a valid expected revision', async (t) => {
        const id = new Types.ObjectId().toString();
        const findSpy = t.mock.method(legalDocumentRepository, 'findById');
        const publishSpy = t.mock.method(legalDocumentRepository, 'publish');

        const invalidRevisions = [
            undefined, null, -1, 1.5, '0', true, NaN,
            Infinity, Number.MAX_SAFE_INTEGER + 1, {}, []
        ];

        for (const revision of invalidRevisions) {
            await expectOperationalError(
                () => publishLegalDocumentService(id, {}, revision),
                'INVALID_LEGAL_DOCUMENT_REVISION', 400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(publishSpy.mock.callCount(), 0);
    });

    test('PLDS-05 — Rejects nonexistent legal documents', async (t) => {
        const id = new Types.ObjectId().toString();
        const publishSpy = t.mock.method(legalDocumentRepository, 'publish');

        await expectOperationalError(
            () => publishLegalDocumentService(id, {}, 0),
            'LEGAL_DOCUMENT_NOT_FOUND', 404
        );

        assert.equal(publishSpy.mock.callCount(), 0);
    });

    test('PLDS-06 — Prevents publication of published and archived documents', async (t) => {
        const document = await createDraft();
        const published = await publishDocument(document);
        const publishSpy = t.mock.method(legalDocumentRepository, 'publish');

        await expectOperationalError(
            () => publishDocument(published),
            'INVALID_LEGAL_DOCUMENT_TRANSITION', 409
        );

        const archived = await legalDocumentRepository.archive(
            published._id, new Date(), { expectedRevision: published.revision }
        );

        await expectOperationalError(
            () => publishDocument(archived),
            'INVALID_LEGAL_DOCUMENT_TRANSITION', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(publishSpy.mock.callCount(), 0);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.revision, 2);
        assert.equal(persisted.publishedAt.getTime(), published.publishedAt.getTime());
        assert.equal(persisted.effectiveAt.getTime(), published.effectiveAt.getTime());
    });

    test('PLDS-07 — Rejects stale revisions before publication', async (t) => {
        const document = await createDraft();

        await legalDocumentRepository.updateDraft(
            document._id, { requiresReacceptance: true }, { expectedRevision: 0 }
        );

        const publishSpy = t.mock.method(legalDocumentRepository, 'publish');

        await expectOperationalError(
            () => publishLegalDocumentService(document._id.toString(), {}, 0),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(publishSpy.mock.callCount(), 0);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.publishedAt, undefined);
        assert.equal(persisted.effectiveAt, undefined);
        assert.equal(persisted.requiresReacceptance, true);
    });

    test('PLDS-08 — Rejects invalid publication data without persisting changes', async (t) => {
        const document = await createDraft();
        const publishSpy = t.mock.method(legalDocumentRepository, 'publish');

        const invalidPublicationData = [
            null,
            [],
            { effectiveAt: 'invalid-date' },
            { effectiveAt: null },
            { effectiveAt: new Date(Date.now() - 86400000).toISOString() },
            { publishedAt: new Date().toISOString() },
            { status: LEGAL_DOCUMENT_STATUS.PUBLISHED },
            { revision: 10 },
            { $set: { status: LEGAL_DOCUMENT_STATUS.PUBLISHED } }
        ];

        for (const publicationData of invalidPublicationData) {
            await expectOperationalError(
                () => publishDocument(document, publicationData),
                'INVALID_LEGAL_DOCUMENT_DATA', 400
            );
        }

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(publishSpy.mock.callCount(), 0);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.revision, 0);
        assert.equal(persisted.publishedAt, undefined);
        assert.equal(persisted.effectiveAt, undefined);
    });

    test('PLDS-09 — Rejects publication after concurrent draft modification', async (t) => {
        const document = await createDraft();
        const originalPublish = legalDocumentRepository.publish;
        let concurrentWriteExecuted = false;

        const publishMock = t.mock.method(
            legalDocumentRepository, 'publish',
            async (id, publicationData, options) => {
                assert.equal(options.expectedRevision, 0);

                if (!concurrentWriteExecuted) {
                    concurrentWriteExecuted = true;

                    await legalDocumentRepository.updateDraft(
                        id, { requiresReacceptance: true }, { expectedRevision: 0 }
                    );
                }

                return originalPublish(id, publicationData, options);
            }
        );

        await expectOperationalError(
            () => publishDocument(document),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(concurrentWriteExecuted, true);
        assert.equal(publishMock.mock.callCount(), 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.requiresReacceptance, true);
        assert.equal(persisted.publishedAt, undefined);
    });

    test('PLDS-10 — Detects concurrent publication before persistence', async (t) => {
        const document = await createDraft();
        const originalPublish = legalDocumentRepository.publish;
        let concurrentPublication;

        const publishMock = t.mock.method(
            legalDocumentRepository, 'publish',
            async (id, publicationData, options) => {
                const publishedAt = new Date();

                concurrentPublication = await originalPublish(
                    id, { publishedAt, effectiveAt: publishedAt },
                    { expectedRevision: 0 }
                );

                return originalPublish(id, publicationData, options);
            }
        );

        await expectOperationalError(
            () => publishDocument(document),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.ok(concurrentPublication);
        assert.equal(publishMock.mock.callCount(), 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.publishedAt.getTime(), concurrentPublication.publishedAt.getTime());
        assert.equal(persisted.effectiveAt.getTime(), concurrentPublication.effectiveAt.getTime());
    });

    test('PLDS-11 — Preserves previously published legal versions', async () => {
        const previousDraft = await createDraft();
        const previousPublished = await publishDocument(previousDraft);

        const nextDraft = await createDraft();
        const futureDate = new Date(Date.now() + 86400000).toISOString();

        const nextPublished = await publishDocument(nextDraft, {
            effectiveAt: futureDate
        });

        const persistedPrevious = await legalDocumentRepository.findById(previousPublished._id);
        const persistedNext = await legalDocumentRepository.findById(nextPublished._id);

        assert.notEqual(persistedPrevious.version, persistedNext.version);
        assert.equal(persistedPrevious.type, persistedNext.type);

        assert.equal(persistedPrevious.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persistedNext.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);

        assert.equal(persistedPrevious.revision, previousPublished.revision);
        assert.equal(persistedPrevious.publishedAt.getTime(), previousPublished.publishedAt.getTime());
        assert.equal(persistedPrevious.effectiveAt.getTime(), previousPublished.effectiveAt.getTime());
        assert.equal(persistedPrevious.updatedAt.getTime(), previousPublished.updatedAt.getTime());

        assert.equal(persistedPrevious.archivedAt, undefined);
        assert.equal(persistedNext.revision, 1);
        assert.equal(persistedNext.effectiveAt.toISOString(), futureDate);
    });

    test('PLDS-12 — Propagates unexpected persistence errors', async (t) => {
        const document = await createDraft();
        const persistenceError = new Error('Simulated publication failure');

        const publishMock = t.mock.method(
            legalDocumentRepository, 'publish',
            async () => { throw persistenceError; }
        );

        await assert.rejects(
            () => publishDocument(document),
            error => error === persistenceError
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(publishMock.mock.callCount(), 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.revision, 0);
        assert.equal(persisted.publishedAt, undefined);
        assert.equal(persisted.effectiveAt, undefined);
    });
});