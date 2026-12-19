import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import { Types } from 'mongoose';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { userConsentRepository } from '../../../../repositories/legal/userConsent.repository.js';
import { createLegalDocumentService } from '../../../../services/legal/documents/createLegalDocument.service.js';
import { publishLegalDocumentService } from '../../../../services/legal/documents/publishLegalDocument.service.js';
import { archiveLegalDocumentService } from '../../../../services/legal/documents/archiveLegalDocument.service.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';
import { connectTestDatabase, disconnectTestDatabase, initializeTestIndexes, assertTestDatabase } from '../../../helpers/testDatabase.js';

// Test configuration
const RUN_VERSION = `${Date.now()}.${randomInt(100000, 999999)}`;
const testVersions = new Set();
const testConsentIds = new Set();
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
                content: 'Contenido original exclusivo para pruebas de archivado.'
            },
            en: {
                title: 'Legal testing document',
                content: 'Original legal content for archival testing.'
            }
        },
        defaultLanguage: 'es',
        requiresAcceptance: true,
        requiresReacceptance: false,
        applicableContexts: [LEGAL_CONTEXTS.REGISTRATION]
    };
};

const createDraft = async () => createLegalDocumentService(createDocumentData());

const createPublishedDocument = async (publicationData = {}) => {
    const document = await createDraft();

    return publishLegalDocumentService(
        document._id.toString(), publicationData, document.revision
    );
};

const archiveDocument = async (document) =>
    archiveLegalDocumentService(document._id.toString(), document.revision);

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

// Extract immutable document properties
const extractImmutableFields = (document) => ({
    id: document._id.toString(),
    type: document.type,
    version: document.version,
    translations: [...document.translations.entries()].map(([language, translation]) => [
        language, { title: translation.title, content: translation.content }
    ]).sort(([first], [second]) => first.localeCompare(second)),
    defaultLanguage: document.defaultLanguage,
    requiresAcceptance: document.requiresAcceptance,
    requiresReacceptance: document.requiresReacceptance,
    applicableContexts: [...document.applicableContexts],
    publishedAt: document.publishedAt.getTime(),
    effectiveAt: document.effectiveAt.getTime(),
    createdAt: document.createdAt.getTime()
});

// Integration tests
describe('ALDS — ArchiveLegalDocument service integration', { concurrency: false }, () => {
    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([LegalDocument, UserConsent]);
    });

    after(async () => {
        try {
            assertTestDatabase();
            await UserConsent.deleteMany({ _id: { $in: [...testConsentIds] } });
            await LegalDocument.deleteMany({ version: { $in: [...testVersions] } });
        } finally {
            await disconnectTestDatabase();
        }
    });

    test('ALDS-01 — Archives a published legal document', async () => {
        const document = await createPublishedDocument();
        const beforeArchival = Date.now();

        const archived = await archiveDocument(document);
        const afterArchival = Date.now();
        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(archived._id.toString(), document._id.toString());
        assert.equal(archived.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(archived.revision, document.revision + 1);
        assert.equal(persisted.revision, document.revision + 1);

        assert.ok(persisted.archivedAt instanceof Date);
        assert.ok(persisted.archivedAt.getTime() >= beforeArchival);
        assert.ok(persisted.archivedAt.getTime() <= afterArchival);
        assert.ok(persisted.archivedAt >= persisted.publishedAt);

        await persisted.validate();
    });

    test('ALDS-02 — Rejects invalid identifiers before accessing repository', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findById');
        const archiveSpy = t.mock.method(legalDocumentRepository, 'archive');
        const invalidIds = [
            undefined, null, '', 'invalid-id', 'a'.repeat(23),
            'z'.repeat(24), 123, {}, [], { $ne: null }
        ];

        for (const id of invalidIds) {
            await expectOperationalError(
                () => archiveLegalDocumentService(id, 1),
                'INVALID_ID', 400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(archiveSpy.mock.callCount(), 0);
    });

    test('ALDS-03 — Requires a valid expected revision', async (t) => {
        const id = new Types.ObjectId().toString();
        const findSpy = t.mock.method(legalDocumentRepository, 'findById');
        const archiveSpy = t.mock.method(legalDocumentRepository, 'archive');
        const invalidRevisions = [
            undefined, null, -1, 1.5, '1', true, NaN,
            Infinity, Number.MAX_SAFE_INTEGER + 1, {}, []
        ];

        for (const revision of invalidRevisions) {
            await expectOperationalError(
                () => archiveLegalDocumentService(id, revision),
                'INVALID_LEGAL_DOCUMENT_REVISION', 400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(archiveSpy.mock.callCount(), 0);
    });

    test('ALDS-04 — Rejects nonexistent legal documents', async (t) => {
        const id = new Types.ObjectId().toString();
        const archiveSpy = t.mock.method(legalDocumentRepository, 'archive');

        await expectOperationalError(
            () => archiveLegalDocumentService(id, 1),
            'LEGAL_DOCUMENT_NOT_FOUND', 404
        );

        assert.equal(archiveSpy.mock.callCount(), 0);
    });

    test('ALDS-05 — Prevents archival of draft and archived documents', async (t) => {
        const draft = await createDraft();
        const published = await createPublishedDocument();
        const archived = await archiveDocument(published);
        const archiveSpy = t.mock.method(legalDocumentRepository, 'archive');

        for (const document of [draft, archived]) {
            await expectOperationalError(
                () => archiveDocument(document),
                'INVALID_LEGAL_DOCUMENT_TRANSITION', 409
            );
        }

        const persistedDraft = await legalDocumentRepository.findById(draft._id);
        const persistedArchived = await legalDocumentRepository.findById(archived._id);

        assert.equal(archiveSpy.mock.callCount(), 0);
        assert.equal(persistedDraft.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persistedDraft.revision, 0);
        assert.equal(persistedDraft.archivedAt, undefined);
        assert.equal(persistedArchived.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persistedArchived.revision, archived.revision);
        assert.equal(persistedArchived.archivedAt.getTime(), archived.archivedAt.getTime());
    });

    test('ALDS-06 — Rejects outdated revisions before archival', async (t) => {
        const document = await createPublishedDocument();
        const archiveSpy = t.mock.method(legalDocumentRepository, 'archive');

        await expectOperationalError(
            () => archiveLegalDocumentService(document._id.toString(), 0),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(archiveSpy.mock.callCount(), 0);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persisted.revision, 1);
        assert.equal(persisted.archivedAt, undefined);
    });

    test('ALDS-07 — Detects concurrent archival before persistence', async (t) => {
        const document = await createPublishedDocument();
        const originalArchive = legalDocumentRepository.archive;
        let concurrentArchival;

        const archiveMock = t.mock.method(
            legalDocumentRepository, 'archive',
            async (id, archivedAt, options) => {
                assert.equal(options.expectedRevision, document.revision);

                concurrentArchival = await originalArchive(
                    id, new Date(), { expectedRevision: document.revision }
                );

                return originalArchive(id, archivedAt, options);
            }
        );

        await expectOperationalError(
            () => archiveDocument(document),
            'LEGAL_DOCUMENT_CONFLICT', 409
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.ok(concurrentArchival);
        assert.equal(archiveMock.mock.callCount(), 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.revision, document.revision + 1);
        assert.equal(persisted.archivedAt.getTime(), concurrentArchival.archivedAt.getTime());
    });

    test('ALDS-08 — Preserves immutable document properties during archival', async () => {
        const document = await createPublishedDocument();
        const originalFields = extractImmutableFields(document);

        await archiveDocument(document);

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.deepEqual(extractImmutableFields(persisted), originalFields);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);
        assert.equal(persisted.revision, document.revision + 1);
        assert.ok(persisted.updatedAt >= document.updatedAt);

        const availableDocument = await LegalDocument.exists({
            _id: document._id,
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED
        });

        assert.equal(availableDocument, null);
    });

    test('ALDS-09 — Preserves existing legal acceptances after archival', async () => {
        const document = await createPublishedDocument();
        const userId = new Types.ObjectId();
        const consentId = new Types.ObjectId();

        testConsentIds.add(consentId);

        const consent = await userConsentRepository.create({
            _id: consentId,
            user: userId,
            document: document._id,
            context: LEGAL_CONTEXTS.REGISTRATION,
            language: 'es'
        });

        const originalConsent = consent.toObject();

        await archiveDocument(document);

        const persistedConsent = await userConsentRepository.findByUserAndDocument(
            userId, document._id
        );

        const persistedDocument = await legalDocumentRepository.findById(document._id);

        assert.ok(persistedConsent);
        assert.deepEqual(persistedConsent.toObject(), originalConsent);
        assert.equal(persistedConsent.document.toString(), document._id.toString());
        assert.equal(persistedDocument.status, LEGAL_DOCUMENT_STATUS.ARCHIVED);

        const consentCount = await userConsentRepository.countByDocument(document._id);
        assert.equal(consentCount, 1);
    });

    test('ALDS-10 — Propagates unexpected persistence errors', async (t) => {
        const document = await createPublishedDocument();
        const persistenceError = new Error('Simulated archival failure');

        const archiveMock = t.mock.method(
            legalDocumentRepository, 'archive',
            async () => { throw persistenceError; }
        );

        await assert.rejects(
            () => archiveDocument(document),
            error => error === persistenceError
        );

        const persisted = await legalDocumentRepository.findById(document._id);

        assert.equal(archiveMock.mock.callCount(), 1);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.PUBLISHED);
        assert.equal(persisted.revision, document.revision);
        assert.equal(persisted.archivedAt, undefined);
    });
});