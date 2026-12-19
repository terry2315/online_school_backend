import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { createLegalDocumentService } from '../../../../services/legal/documents/createLegalDocument.service.js';
import { getLegalDocumentsService } from '../../../../services/legal/documents/getLegalDocuments.service.js';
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
const TEST_VERSION = `${Date.now()}.${randomInt(100000, 999999)}.1`;
const EMPTY_VERSION = `${Date.now()}.${randomInt(100000, 999999)}.2`;
const createdDocuments = new Set();

// Test data factory
const createDocumentData = (type, overrides = {}) => ({
    type,
    version: TEST_VERSION,
    translations: {
        es: {
            title: 'Documento legal de testing',
            content: 'Contenido exclusivo para pruebas.'
        }
    },
    defaultLanguage: 'es',
    requiresAcceptance: true,
    requiresReacceptance: false,
    applicableContexts: [LEGAL_CONTEXTS.REGISTRATION],
    ...overrides
});

// Create controlled test document
const createTrackedDocument = async (type, overrides = {}) => {
    const document = await createLegalDocumentService(
        createDocumentData(type, overrides)
    );

    createdDocuments.add(document._id.toString());

    return document;
};

// Assert pagination metadata
const expectPagination = (result, expected) => {
    assert.ok(Array.isArray(result.documents));
    assert.deepEqual(result.pagination, expected);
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

describe('GLDLS — GetLegalDocuments service integration', { concurrency: false }, () => {
    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([LegalDocument]);

        // Create five documents sharing an exclusive test version
        await createTrackedDocument(
            LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
        );

        await createTrackedDocument(
            LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY,
            {
                requiresAcceptance: false,
                applicableContexts: [LEGAL_CONTEXTS.REGISTRATION]
            }
        );

        await createTrackedDocument(
            LEGAL_DOCUMENT_TYPES.COMMUNITY_GUIDELINES,
            {
                applicableContexts: [LEGAL_CONTEXTS.COMMUNITY]
            }
        );

        await createTrackedDocument(
            LEGAL_DOCUMENT_TYPES.REFUND_POLICY,
            {
                applicableContexts: [LEGAL_CONTEXTS.COURSE_PURCHASE]
            }
        );

        const document = await createTrackedDocument(
            LEGAL_DOCUMENT_TYPES.SUBSCRIPTION_TERMS,
            {
                applicableContexts: [LEGAL_CONTEXTS.SUBSCRIPTION]
            }
        );

        const publishedAt = new Date();

        await legalDocumentRepository.publish(document._id, {
            publishedAt,
            effectiveAt: publishedAt
        });
    });

    after(async () => {
        try {
            assertTestDatabase();

            // Remove only documents created by this suite
            await LegalDocument.deleteMany({
                _id: { $in: [...createdDocuments] }
            });
        } finally {
            await disconnectTestDatabase();
        }
    });

    test('GLDLS-01 — Applies default pagination values', async () => {
        const result = await getLegalDocumentsService({
            version: TEST_VERSION
        });

        assert.equal(result.documents.length, 5);

        expectPagination(result, {
            page: 1,
            limit: 20,
            total: 5,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false
        });
    });

    test('GLDLS-02 — Applies filters and counts matching documents', async () => {
        const scenarios = [
            {
                filters: { status: LEGAL_DOCUMENT_STATUS.DRAFT },
                expectedTotal: 4,
                verify: document =>
                    document.status === LEGAL_DOCUMENT_STATUS.DRAFT
            },
            {
                filters: { status: LEGAL_DOCUMENT_STATUS.PUBLISHED },
                expectedTotal: 1,
                verify: document =>
                    document.status === LEGAL_DOCUMENT_STATUS.PUBLISHED
            },
            {
                filters: { context: LEGAL_CONTEXTS.REGISTRATION },
                expectedTotal: 2,
                verify: document =>
                    document.applicableContexts.includes(LEGAL_CONTEXTS.REGISTRATION)
            },
            {
                filters: { requiresAcceptance: 'true' },
                expectedTotal: 4,
                verify: document => document.requiresAcceptance === true
            },
            {
                filters: { requiresAcceptance: 'false' },
                expectedTotal: 1,
                verify: document => document.requiresAcceptance === false
            },
            {
                filters: {
                    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
                },
                expectedTotal: 1,
                verify: document =>
                    document.type === LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
            },
            {
                filters: {
                    context: LEGAL_CONTEXTS.REGISTRATION,
                    requiresAcceptance: 'true',
                    status: LEGAL_DOCUMENT_STATUS.DRAFT
                },
                expectedTotal: 1,
                verify: document =>
                    document.applicableContexts.includes(LEGAL_CONTEXTS.REGISTRATION) &&
                    document.requiresAcceptance === true &&
                    document.status === LEGAL_DOCUMENT_STATUS.DRAFT
            }
        ];

        for (const scenario of scenarios) {
            const result = await getLegalDocumentsService({
                version: TEST_VERSION,
                ...scenario.filters
            });

            assert.equal(result.documents.length, scenario.expectedTotal);
            assert.equal(result.pagination.total, scenario.expectedTotal);
            assert.ok(result.documents.every(scenario.verify));
        }
    });

    test('GLDLS-03 — Returns different pages without duplicated documents', async () => {
        const first = await getLegalDocumentsService({
            version: TEST_VERSION,
            page: '1',
            limit: '2'
        });

        const second = await getLegalDocumentsService({
            version: TEST_VERSION,
            page: '2',
            limit: '2'
        });

        const third = await getLegalDocumentsService({
            version: TEST_VERSION,
            page: '3',
            limit: '2'
        });

        assert.equal(first.documents.length, 2);
        assert.equal(second.documents.length, 2);
        assert.equal(third.documents.length, 1);

        const documentIds = [
            ...first.documents,
            ...second.documents,
            ...third.documents
        ].map(document => document._id.toString());

        assert.equal(new Set(documentIds).size, 5);
        assert.deepEqual(new Set(documentIds), createdDocuments);
    });

    test('GLDLS-04 — Calculates pagination navigation metadata', async () => {
        const scenarios = [
            {
                page: 1,
                hasNextPage: true,
                hasPreviousPage: false
            },
            {
                page: 2,
                hasNextPage: true,
                hasPreviousPage: true
            },
            {
                page: 3,
                hasNextPage: false,
                hasPreviousPage: true
            }
        ];

        for (const scenario of scenarios) {
            const result = await getLegalDocumentsService({
                version: TEST_VERSION,
                page: scenario.page,
                limit: 2
            });

            expectPagination(result, {
                page: scenario.page,
                limit: 2,
                total: 5,
                totalPages: 3,
                hasNextPage: scenario.hasNextPage,
                hasPreviousPage: scenario.hasPreviousPage
            });
        }
    });

    test('GLDLS-05 — Returns empty results without throwing an error', async () => {
        const result = await getLegalDocumentsService({
            version: EMPTY_VERSION
        });

        assert.deepEqual(result.documents, []);

        expectPagination(result, {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            hasNextPage: false,
            hasPreviousPage: false
        });
    });

    test('GLDLS-06 — Preserves requested page outside available range', async () => {
        const result = await getLegalDocumentsService({
            version: TEST_VERSION,
            page: 10,
            limit: 2
        });

        assert.deepEqual(result.documents, []);

        expectPagination(result, {
            page: 10,
            limit: 2,
            total: 5,
            totalPages: 3,
            hasNextPage: false,
            hasPreviousPage: true
        });
    });

    test('GLDLS-07 — Rejects invalid queries before accessing repository', async (t) => {
        const findSpy = t.mock.method(legalDocumentRepository, 'findAll');
        const countSpy = t.mock.method(legalDocumentRepository, 'countDocuments');

        const invalidQueries = [
            null,
            { page: '0' },
            { limit: '101' },
            { status: 'INVALID_STATUS' },
            { requiresAcceptance: 'yes' },
            { status: { $ne: 'DRAFT' } },
            { $where: 'unauthorized' }
        ];

        for (const query of invalidQueries) {
            await expectOperationalError(
                () => getLegalDocumentsService(query),
                'INVALID_LEGAL_DOCUMENT_DATA',
                400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
        assert.equal(countSpy.mock.callCount(), 0);
    });

    test('GLDLS-08 — Propagates errors from either repository operation', async (t) => {
        const findError = new Error('Simulated findAll failure');
        const countError = new Error('Simulated countDocuments failure');

        const findMock = t.mock.method(
            legalDocumentRepository,
            'findAll',
            async () => {
                throw findError;
            }
        );

        const countMock = t.mock.method(
            legalDocumentRepository,
            'countDocuments',
            async () => 5
        );

        await assert.rejects(
            () => getLegalDocumentsService({ version: TEST_VERSION }),
            error => error === findError
        );

        findMock.mock.mockImplementation(async () => []);

        countMock.mock.mockImplementation(async () => {
            throw countError;
        });

        await assert.rejects(
            () => getLegalDocumentsService({ version: TEST_VERSION }),
            error => error === countError
        );

        assert.equal(findMock.mock.callCount(), 2);
        assert.equal(countMock.mock.callCount(), 2);
    });
});