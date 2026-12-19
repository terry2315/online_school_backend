import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { createLegalDocumentService } from '../../../../services/legal/documents/createLegalDocument.service.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

import {
    connectTestDatabase,
    disconnectTestDatabase,
    initializeTestIndexes,
    assertTestDatabase
} from '../../../helpers/testDatabase.js';

// Test configuration
const RUN_VERSION = `${Date.now()}.${randomInt(100000, 999999)}`;
const createdDocuments = new Set();
const testVersions = new Set();

let versionSequence = 0;

// Generate unique test versions
const createVersion = () => {
    const version = `${RUN_VERSION}.${++versionSequence}`;
    testVersions.add(version);
    return version;
};

// Test data factory
const createDocumentData = (overrides = {}) => ({
    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
    version: createVersion(),
    translations: {
        es: {
            title: 'Términos y Condiciones',
            content: 'Contenido legal exclusivo para testing.'
        }
    },
    defaultLanguage: 'es',
    requiresAcceptance: true,
    requiresReacceptance: false,
    applicableContexts: [LEGAL_CONTEXTS.REGISTRATION],
    ...overrides
});

// Track created documents
const createTrackedDocument = async (data) => {
    const document = await createLegalDocumentService(data);
    createdDocuments.add(document._id.toString());
    return document;
};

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

describe('CLDS — CreateLegalDocument service integration', { concurrency: false }, () => {

    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([LegalDocument]);
    });

    after(async () => {
        try {
            assertTestDatabase();

            // Remove only documents belonging to this test execution
            await LegalDocument.deleteMany({
                $or: [
                    { _id: { $in: [...createdDocuments] } },
                    { version: { $in: [...testVersions] } }
                ]
            });
        } finally {
            await disconnectTestDatabase();
        }
    });

    test('CLDS-01 — Creates and persists a normalized draft', async () => {
        const data = createDocumentData({
            translations: {
                ES: {
                    title: ' Términos legales ',
                    content: ' Contenido legal. '
                }
            },
            defaultLanguage: ' ES '
        });

        const document = await createTrackedDocument(data);
        const persisted = await LegalDocument.findById(document._id);

        assert.ok(persisted);
        assert.equal(persisted.type, data.type);
        assert.equal(persisted.version, data.version);
        assert.equal(persisted.status, LEGAL_DOCUMENT_STATUS.DRAFT);
        assert.equal(persisted.defaultLanguage, 'es');
        assert.equal(persisted.translations.get('es').title, 'Términos legales');
        assert.equal(persisted.translations.get('es').content, 'Contenido legal.');
        assert.equal(persisted.publishedAt, undefined);
        assert.equal(persisted.effectiveAt, undefined);
    });

    test('CLDS-02 — Rejects invalid data without persisting documents', async () => {
        const data = createDocumentData({
            requiresAcceptance: 'true'
        });

        await expectOperationalError(
            () => createLegalDocumentService(data),
            'INVALID_LEGAL_DOCUMENT_DATA',
            400
        );

        const total = await LegalDocument.countDocuments({
            type: data.type,
            version: data.version
        });

        assert.equal(total, 0);
    });

    test('CLDS-03 — Rejects an existing type and version', async () => {
        const data = createDocumentData();

        await createTrackedDocument(data);

        await assert.rejects(
            () => createLegalDocumentService(data),
            error => {
                assert.equal(error.name, 'AppError');
                assert.equal(error.statusCode, 409);
                assert.equal(error.isOperational, true);
                assert.equal(error.code, 'LEGAL_DOCUMENT_VERSION_ALREADY_EXISTS');
                assert.deepEqual(error.details, {
                    type: data.type,
                    version: data.version
                });

                return true;
            }
        );

        const total = await LegalDocument.countDocuments({
            type: data.type,
            version: data.version
        });

        assert.equal(total, 1);
    });

    test('CLDS-04 — Allows different versions of the same type', async () => {
        const firstData = createDocumentData();
        const secondData = createDocumentData();

        const first = await createTrackedDocument(firstData);
        const second = await createTrackedDocument(secondData);

        assert.equal(first.type, second.type);
        assert.notEqual(first.version, second.version);
        assert.notEqual(first._id.toString(), second._id.toString());
    });

    test('CLDS-05 — Allows the same version for different types', async () => {
        const version = createVersion();

        const first = await createTrackedDocument(createDocumentData({
            version,
            type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
        }));

        const second = await createTrackedDocument(createDocumentData({
            version,
            type: LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY
        }));

        assert.equal(first.version, second.version);
        assert.notEqual(first.type, second.type);
        assert.notEqual(first._id.toString(), second._id.toString());
    });

    test('CLDS-06 — Protects against concurrent duplicate creations', async () => {
        const data = createDocumentData();

        const results = await Promise.allSettled([
            createTrackedDocument(data),
            createTrackedDocument(data),
            createTrackedDocument(data)
        ]);

        const fulfilled = results.filter(result => result.status === 'fulfilled');
        const rejected = results.filter(result => result.status === 'rejected');

        assert.equal(fulfilled.length, 1);
        assert.equal(rejected.length, 2);

        for (const result of rejected) {
            assert.equal(result.reason.name, 'AppError');
            assert.equal(result.reason.statusCode, 409);
            assert.equal(result.reason.code, 'LEGAL_DOCUMENT_VERSION_ALREADY_EXISTS');
        }

        const total = await LegalDocument.countDocuments({
            type: data.type,
            version: data.version
        });

        assert.equal(total, 1);
    });

    test('CLDS-07 — Handles a real duplicate key after the preliminary check', async (t) => {
        const data = createDocumentData();

        await createTrackedDocument(data);

        // Simulate an outdated existence check
        const findMock = t.mock.method(
            legalDocumentRepository,
            'findByTypeAndVersion',
            async () => null
        );

        const createSpy = t.mock.method(
            legalDocumentRepository,
            'create'
        );

        await expectOperationalError(
            () => createLegalDocumentService(data),
            'LEGAL_DOCUMENT_VERSION_ALREADY_EXISTS',
            409
        );

        assert.equal(findMock.mock.callCount(), 1);
        assert.equal(createSpy.mock.callCount(), 1);

        const total = await LegalDocument.countDocuments({
            type: data.type,
            version: data.version
        });

        assert.equal(total, 1);
    });

    test('CLDS-08 — Propagates unexpected persistence errors', async (t) => {
        const data = createDocumentData();
        const persistenceError = new Error('Simulated database failure');

        t.mock.method(legalDocumentRepository, 'create', async () => {
            throw persistenceError;
        });

        await assert.rejects(
            () => createLegalDocumentService(data),
            error => {
                assert.equal(error, persistenceError);
                return true;
            }
        );
    });

    test('CLDS-09 — Does not misclassify unrelated duplicate key errors', async (t) => {
        const data = createDocumentData();

        const duplicateError = Object.assign(new Error('Duplicate identifier'), {
            code: 11000,
            keyPattern: { _id: 1 }
        });

        t.mock.method(legalDocumentRepository, 'create', async () => {
            throw duplicateError;
        });

        await assert.rejects(
            () => createLegalDocumentService(data),
            error => {
                assert.equal(error, duplicateError);
                assert.equal(error.code, 11000);
                return true;
            }
        );
    });
});