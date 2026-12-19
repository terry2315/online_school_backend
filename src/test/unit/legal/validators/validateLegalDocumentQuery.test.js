import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
    validateLegalDocumentQuery
} from '../../../../validators/legal/validateLegalDocumentQuery.js';

import {
    LEGAL_DOCUMENT_TYPES
} from '../../../../constants/legal/legalDocumentTypes.constants.js';

import {
    LEGAL_DOCUMENT_STATUS
} from '../../../../constants/legal/legalDocumentStatus.constants.js';

import {
    LEGAL_CONTEXTS
} from '../../../../constants/legal/legalContexts.constants.js';

// ========================================
// ASSERT OPERATIONAL ERROR
// ========================================

const expectValidationError = (
    query,
    field,
    expectedCode
) => {

    assert.throws(
        () => validateLegalDocumentQuery(query),

        error => {

            assert.equal(error.name, 'AppError');

            assert.equal(error.isOperational, true);

            assert.equal(error.statusCode, 400);

            assert.equal(
                error.code,
                'INVALID_LEGAL_DOCUMENT_DATA'
            );

            if (field !== undefined) {

                assert.ok(
                    error.details?.[field],
                    `Missing error for field: ${field}`
                );

                assert.equal(
                    error.details[field].code,
                    expectedCode
                );
            }

            return true;
        }
    );
};

// ========================================
// A — STRUCTURE AND DEFAULT VALUES
// ========================================

describe('VLQ-A — Structure and default values', () => {

    test('VLQ-A01 — Applies default query values', () => {

        for (const query of [undefined, {}]) {

            assert.deepEqual(
                validateLegalDocumentQuery(query),
                {
                    filters: {},
                    pagination: {
                        page: 1,
                        limit: 20
                    }
                }
            );
        }
    });

    test('VLQ-A02 — Rejects invalid query objects', () => {

        const invalidQueries = [
            null,
            [],
            'invalid',
            123,
            true,
            new Date()
        ];

        for (const query of invalidQueries) {

            expectValidationError(query);
        }
    });

    test('VLQ-A03 — Accepts null-prototype query objects', () => {

        const query = Object.assign(
            Object.create(null),
            {
                status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
                page: '2'
            }
        );

        assert.deepEqual(
            validateLegalDocumentQuery(query),
            {
                filters: {
                    status: LEGAL_DOCUMENT_STATUS.PUBLISHED
                },
                pagination: {
                    page: 2,
                    limit: 20
                }
            }
        );
    });
});

// ========================================
// B — DOCUMENT FILTERS
// ========================================

describe('VLQ-B — Document filters', () => {

    test('VLQ-B01 — Accepts all configured document types', () => {

        for (
            const type of Object.values(LEGAL_DOCUMENT_TYPES)
        ) {

            const result = validateLegalDocumentQuery({
                type
            });

            assert.deepEqual(result.filters, {
                type
            });
        }
    });

    test('VLQ-B02 — Accepts all configured document statuses', () => {

        for (
            const status of Object.values(LEGAL_DOCUMENT_STATUS)
        ) {

            const result = validateLegalDocumentQuery({
                status
            });

            assert.deepEqual(result.filters, {
                status
            });
        }
    });

    test('VLQ-B03 — Maps public context to applicableContexts', () => {

        for (
            const context of Object.values(LEGAL_CONTEXTS)
        ) {

            const result = validateLegalDocumentQuery({
                context
            });

            assert.deepEqual(result.filters, {
                applicableContexts: context
            });

            assert.equal(
                Object.hasOwn(result.filters, 'context'),
                false
            );
        }
    });

    test('VLQ-B04 — Normalizes and combines document filters', () => {

        const result = validateLegalDocumentQuery({
            type: ' TERMS_AND_CONDITIONS ',
            version: ' 1.2.0 ',
            status: ' PUBLISHED ',
            context: ' REGISTRATION ',
            requiresAcceptance: 'true',
            requiresReacceptance: 'false',
            page: '2',
            limit: '10'
        });

        assert.deepEqual(result, {

            filters: {
                type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
                version: '1.2.0',
                status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
                applicableContexts: LEGAL_CONTEXTS.REGISTRATION,
                requiresAcceptance: true,
                requiresReacceptance: false
            },

            pagination: {
                page: 2,
                limit: 10
            }
        });
    });

    test('VLQ-B05 — Rejects invalid document filters', () => {

        const scenarios = [
            {
                field: 'type',
                code: 'INVALID_LEGAL_DOCUMENT_TYPE',
                values: [
                    'UNKNOWN',
                    'terms_and_conditions',
                    '',
                    null,
                    undefined,
                    123
                ]
            },
            {
                field: 'version',
                code: 'INVALID_LEGAL_DOCUMENT_VERSION',
                values: [
                    '1',
                    '1.0',
                    'v1.0.0',
                    '1.a.0',
                    '',
                    null,
                    undefined,
                    123
                ]
            },
            {
                field: 'status',
                code: 'INVALID_LEGAL_DOCUMENT_STATUS',
                values: [
                    'UNKNOWN',
                    'published',
                    '',
                    null,
                    undefined,
                    true
                ]
            },
            {
                field: 'context',
                code: 'INVALID_LEGAL_CONTEXT',
                values: [
                    'UNKNOWN',
                    'registration',
                    '',
                    null,
                    undefined,
                    123
                ]
            }
        ];

        for (const scenario of scenarios) {

            for (const value of scenario.values) {

                expectValidationError(
                    {
                        [scenario.field]: value
                    },
                    scenario.field,
                    scenario.code
                );
            }
        }
    });
});

// ========================================
// C — BOOLEAN NORMALIZATION
// ========================================

describe('VLQ-C — Boolean normalization', () => {

    test('VLQ-C01 — Normalizes valid boolean query values', () => {

        const fields = [
            'requiresAcceptance',
            'requiresReacceptance'
        ];

        const cases = [
            [true, true],
            ['true', true],
            [false, false],
            ['false', false]
        ];

        for (const field of fields) {

            for (const [input, expected] of cases) {

                const result = validateLegalDocumentQuery({
                    [field]: input
                });

                assert.equal(
                    result.filters[field],
                    expected
                );
            }
        }
    });

    test('VLQ-C02 — Rejects ambiguous boolean values', () => {

        const invalidValues = [
            'TRUE',
            'FALSE',
            ' true ',
            'yes',
            'no',
            '1',
            '0',
            1,
            0,
            null,
            undefined,
            '',
            {},
            []
        ];

        for (const field of [
            'requiresAcceptance',
            'requiresReacceptance'
        ]) {

            for (const value of invalidValues) {

                expectValidationError(
                    {
                        [field]: value
                    },
                    field,
                    'INVALID_DATA'
                );
            }
        }
    });

    test('VLQ-C03 — Does not apply creation rules to query filters', () => {

        const result = validateLegalDocumentQuery({
            requiresAcceptance: 'false',
            requiresReacceptance: 'true'
        });

        assert.deepEqual(result.filters, {
            requiresAcceptance: false,
            requiresReacceptance: true
        });
    });
});

// ========================================
// D — PAGINATION
// ========================================

describe('VLQ-D — Pagination', () => {

    test('VLQ-D01 — Normalizes numeric pagination parameters', () => {

        for (const query of [
            { page: '3', limit: '25' },
            { page: 3, limit: 25 }
        ]) {

            const result = validateLegalDocumentQuery(query);

            assert.deepEqual(result.pagination, {
                page: 3,
                limit: 25
            });
        }
    });

    test('VLQ-D02 — Preserves defaults for omitted pagination fields', () => {

        assert.deepEqual(
            validateLegalDocumentQuery({
                page: '5'
            }).pagination,
            {
                page: 5,
                limit: 20
            }
        );

        assert.deepEqual(
            validateLegalDocumentQuery({
                limit: '50'
            }).pagination,
            {
                page: 1,
                limit: 50
            }
        );
    });

    test('VLQ-D03 — Accepts pagination boundaries', () => {

        const minimum = validateLegalDocumentQuery({
            page: '1',
            limit: '1'
        });

        assert.deepEqual(minimum.pagination, {
            page: 1,
            limit: 1
        });

        const maximum = validateLegalDocumentQuery({
            page: '10000',
            limit: '100'
        });

        assert.deepEqual(maximum.pagination, {
            page: 10000,
            limit: 100
        });
    });

    test('VLQ-D04 — Rejects pagination values outside allowed limits', () => {

        const scenarios = [
            ['page', 0],
            ['page', -1],
            ['page', 10001],
            ['page', '10001'],
            ['limit', 0],
            ['limit', -1],
            ['limit', 101],
            ['limit', '101']
        ];

        for (const [field, value] of scenarios) {

            expectValidationError(
                {
                    [field]: value
                },
                field,
                'INVALID_DATA'
            );
        }
    });

    test('VLQ-D05 — Rejects malformed and unsafe integers', () => {

        const invalidValues = [
            '10abc',
            '2.5',
            '1e3',
            '0x10',
            '+2',
            ' 2 ',
            '',
            'Infinity',
            '9007199254740992',
            Number.MAX_SAFE_INTEGER + 1,
            2.5,
            NaN,
            Infinity,
            null,
            undefined,
            true,
            {},
            []
        ];

        for (const field of ['page', 'limit']) {

            for (const value of invalidValues) {

                expectValidationError(
                    {
                        [field]: value
                    },
                    field,
                    'INVALID_DATA'
                );
            }
        }
    });
});

// ========================================
// E — SECURITY AND NOSQL INJECTION
// ========================================

describe('VLQ-E — Security and NoSQL injection', () => {

    test('VLQ-E01 — Rejects unauthorized query properties', () => {

        const restrictedFields = [
            '_id',
            'publishedAt',
            'effectiveAt',
            'archivedAt',
            'createdAt',
            'updatedAt',
            'applicableContexts',
            'translations',
            'sort',
            'projection',
            'populate',
            'options',
            'session'
        ];

        for (const field of restrictedFields) {

            expectValidationError(
                {
                    [field]: 'unauthorized'
                },
                'unknownFields',
                'INVALID_DATA'
            );
        }
    });

    test('VLQ-E02 — Rejects top-level MongoDB query operators', () => {

        const operators = [
            '$where',
            '$or',
            '$and',
            '$expr',
            '$regex'
        ];

        for (const operator of operators) {

            expectValidationError(
                {
                    [operator]: {}
                },
                'unknownFields',
                'INVALID_DATA'
            );
        }
    });

    test('VLQ-E03 — Rejects nested operators and repeated parameters', () => {

        const fields = [
            ['type', 'INVALID_LEGAL_DOCUMENT_TYPE'],
            ['version', 'INVALID_LEGAL_DOCUMENT_VERSION'],
            ['status', 'INVALID_LEGAL_DOCUMENT_STATUS'],
            ['context', 'INVALID_LEGAL_CONTEXT'],
            ['requiresAcceptance', 'INVALID_DATA'],
            ['requiresReacceptance', 'INVALID_DATA'],
            ['page', 'INVALID_DATA'],
            ['limit', 'INVALID_DATA']
        ];

        const invalidValues = [
            { $ne: null },
            { $gt: 0 },
            { $regex: '.*' },
            ['1', '2']
        ];

        for (const [field, code] of fields) {

            for (const value of invalidValues) {

                expectValidationError(
                    {
                        [field]: value
                    },
                    field,
                    code
                );
            }
        }
    });

    test('VLQ-E04 — Rejects prototype-related and dotted properties', () => {

        const queries = [

            JSON.parse(
                '{"__proto__":{"polluted":true}}'
            ),

            {
                constructor: {
                    prototype: {
                        polluted: true
                    }
                }
            },

            {
                'translations.es.title': 'Unauthorized'
            },

            {
                'status[$ne]': 'DRAFT'
            }
        ];

        for (const query of queries) {

            expectValidationError(
                query,
                'unknownFields',
                'INVALID_DATA'
            );
        }

        assert.equal(
            Object.prototype.polluted,
            undefined
        );
    });
});

// ========================================
// F — DATA INTEGRITY AND ERROR STRUCTURE
// ========================================

describe('VLQ-F — Data integrity and error structure', () => {

    test('VLQ-F01 — Does not mutate input or share result objects', () => {

        const query = {
            status: ' PUBLISHED ',
            requiresAcceptance: 'false',
            page: '2',
            limit: '10'
        };

        const originalQuery = structuredClone(query);

        const firstResult =
            validateLegalDocumentQuery(query);

        const secondResult =
            validateLegalDocumentQuery(query);

        assert.deepEqual(query, originalQuery);

        assert.deepEqual(firstResult, secondResult);

        assert.notEqual(
            firstResult.filters,
            secondResult.filters
        );

        assert.notEqual(
            firstResult.pagination,
            secondResult.pagination
        );
    });

    test('VLQ-F02 — Accumulates multiple query validation errors', () => {

        assert.throws(
            () => validateLegalDocumentQuery({

                type: 'UNKNOWN',

                version: 'invalid',

                status: 'UNKNOWN',

                context: 'UNKNOWN',

                requiresAcceptance: 'yes',

                page: '0',

                limit: '101',

                sort: 'unauthorized'
            }),

            error => {

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_DOCUMENT_DATA'
                );

                const expectedFields = [
                    'type',
                    'version',
                    'status',
                    'context',
                    'requiresAcceptance',
                    'page',
                    'limit',
                    'unknownFields'
                ];

                assert.deepEqual(
                    Object.keys(error.details).sort(),
                    expectedFields.sort()
                );

                return true;
            }
        );
    });

    test('VLQ-F03 — Preserves structured errors and pagination parameters', () => {

        assert.throws(
            () => validateLegalDocumentQuery({

                page: '0',

                limit: '101',

                requiresAcceptance: 'yes'
            }),

            error => {

                assert.equal(error.name, 'AppError');

                assert.equal(error.statusCode, 400);

                assert.equal(error.isOperational, true);

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_DOCUMENT_DATA'
                );

                assert.deepEqual(
                    error.details.page.params,
                    {
                        min: 1,
                        max: 10000
                    }
                );

                assert.deepEqual(
                    error.details.limit.params,
                    {
                        min: 1,
                        max: 100
                    }
                );

                assert.deepEqual(
                    error.details.requiresAcceptance.params,
                    {
                        reason: 'INVALID_BOOLEAN'
                    }
                );

                for (
                    const fieldError of Object.values(error.details)
                ) {

                    assert.equal(
                        fieldError.code,
                        'INVALID_DATA'
                    );

                    assert.equal(
                        typeof fieldError.message,
                        'string'
                    );
                }

                return true;
            }
        );
    });
});