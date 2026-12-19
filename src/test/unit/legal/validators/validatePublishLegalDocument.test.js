import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
    validatePublishLegalDocument
} from '../../../../validators/legal/validatePublishLegalDocument.js';

import {
    LEGAL_DOCUMENT_TYPES
} from '../../../../constants/legal/legalDocumentTypes.constants.js';

import {
    LEGAL_DOCUMENT_STATUS
} from '../../../../constants/legal/legalDocumentStatus.constants.js';

import {
    LEGAL_CONTEXTS
} from '../../../../constants/legal/legalContexts.constants.js';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';

// ========================================
// TEST CONFIGURATION
// ========================================

const REFERENCE_DATE =
    '2027-01-01T00:00:00.000Z';

const FUTURE_DATE =
    '2027-02-01T00:00:00.000Z';

// ========================================
// REFERENCE DATE FACTORY
// ========================================

const createReferenceDate = () =>
    new Date(REFERENCE_DATE);

// ========================================
// LEGAL DOCUMENT FACTORY
// ========================================

const createDocument = () => new LegalDocument({

    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,

    version: '1.0.0',

    status: LEGAL_DOCUMENT_STATUS.DRAFT,

    translations: {
        es: {
            title: 'Términos y Condiciones',
            content: 'Contenido legal para testing.'
        }
    },

    defaultLanguage: 'es',

    requiresAcceptance: true,

    requiresReacceptance: false,

    applicableContexts: [
        LEGAL_CONTEXTS.REGISTRATION
    ]
});

// ========================================
// ASSERT OPERATIONAL ERROR
// ========================================

const expectValidationError = (
    data,
    field,
    expectedCode
) => {

    assert.throws(
        () => validatePublishLegalDocument(
            data,
            createReferenceDate()
        ),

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
// A — STRUCTURAL VALIDATION
// ========================================

describe('VPLD-A — Structural validation', () => {

    test('VPLD-A01 — Accepts empty publication object', () => {

        const result = validatePublishLegalDocument(
            {},
            createReferenceDate()
        );

        assert.ok(result.publishedAt instanceof Date);

        assert.ok(result.effectiveAt instanceof Date);
    });

    test('VPLD-A02 — Accepts omitted publication data', () => {

        const result = validatePublishLegalDocument(
            undefined,
            createReferenceDate()
        );

        assert.equal(
            result.publishedAt.toISOString(),
            REFERENCE_DATE
        );

        assert.equal(
            result.effectiveAt.toISOString(),
            REFERENCE_DATE
        );
    });

    test('VPLD-A03 — Rejects invalid input objects', () => {

        const invalidInputs = [
            null,
            [],
            'invalid',
            123,
            true,
            new Date()
        ];

        for (const input of invalidInputs) {

            expectValidationError(input);
        }
    });

    test('VPLD-A04 — Returns only authorized publication fields', () => {

        const result = validatePublishLegalDocument(
            {},
            createReferenceDate()
        );

        assert.deepEqual(
            Object.keys(result).sort(),
            [
                'publishedAt',
                'effectiveAt'
            ].sort()
        );
    });
});

// ========================================
// B — IMMEDIATE PUBLICATION
// ========================================

describe('VPLD-B — Immediate publication', () => {

    test('VPLD-B01 — Generates publication date from server reference', () => {

        const result = validatePublishLegalDocument(
            {},
            createReferenceDate()
        );

        assert.equal(
            result.publishedAt.toISOString(),
            REFERENCE_DATE
        );
    });

    test('VPLD-B02 — Generates equal publication and effective dates', () => {

        const result = validatePublishLegalDocument(
            {},
            createReferenceDate()
        );

        assert.equal(
            result.publishedAt.getTime(),
            result.effectiveAt.getTime()
        );
    });

    test('VPLD-B03 — Creates independent Date instances', () => {

        const referenceDate = createReferenceDate();

        const result = validatePublishLegalDocument(
            {},
            referenceDate
        );

        assert.notEqual(
            result.publishedAt,
            referenceDate
        );

        assert.notEqual(
            result.effectiveAt,
            referenceDate
        );

        assert.notEqual(
            result.publishedAt,
            result.effectiveAt
        );
    });

    test('VPLD-B04 — Uses current server time by default', () => {

        const before = Date.now();

        const result = validatePublishLegalDocument({});

        const after = Date.now();

        assert.ok(
            result.publishedAt.getTime() >= before
        );

        assert.ok(
            result.publishedAt.getTime() <= after
        );

        assert.equal(
            result.effectiveAt.getTime(),
            result.publishedAt.getTime()
        );
    });
});

// ========================================
// C — SCHEDULED EFFECTIVE DATE
// ========================================

describe('VPLD-C — Scheduled effective date', () => {

    test('VPLD-C01 — Accepts future effective date', () => {

        const result = validatePublishLegalDocument(
            {
                effectiveAt: FUTURE_DATE
            },
            createReferenceDate()
        );

        assert.equal(
            result.publishedAt.toISOString(),
            REFERENCE_DATE
        );

        assert.equal(
            result.effectiveAt.toISOString(),
            FUTURE_DATE
        );
    });

    test('VPLD-C02 — Accepts effective date equal to publication date', () => {

        const result = validatePublishLegalDocument(
            {
                effectiveAt: REFERENCE_DATE
            },
            createReferenceDate()
        );

        assert.equal(
            result.publishedAt.getTime(),
            result.effectiveAt.getTime()
        );
    });

    test('VPLD-C03 — Rejects effective date before publication', () => {

        expectValidationError(
            {
                effectiveAt:
                    '2026-12-31T23:59:59.999Z'
            },

            'effectiveAt',

            'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE'
        );
    });

    test('VPLD-C04 — Accepts effective date one millisecond after publication', () => {

        const referenceDate = createReferenceDate();

        const futureDate = new Date(
            referenceDate.getTime() + 1
        );

        const result = validatePublishLegalDocument(
            {
                effectiveAt: futureDate.toISOString()
            },
            referenceDate
        );

        assert.equal(
            result.effectiveAt.getTime() -
            result.publishedAt.getTime(),

            1
        );
    });
});

// ========================================
// D — DATE FORMAT AND CALENDAR VALIDATION
// ========================================

describe('VPLD-D — Date format and calendar validation', () => {

    test('VPLD-D01 — Rejects invalid effective date types', () => {

        const invalidValues = [
            null,
            undefined,
            '',
            1798761600000,
            true,
            false,
            {},
            [],
            new Date(FUTURE_DATE)
        ];

        for (const value of invalidValues) {

            expectValidationError(
                {
                    effectiveAt: value
                },

                'effectiveAt',

                'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE'
            );
        }
    });

    test('VPLD-D02 — Rejects noncanonical date formats', () => {

        const invalidDates = [
            '2027-02-01',
            '01/02/2027',
            '2027-02-01T00:00:00Z',
            '2027-02-01T00:00:00.000',
            '2027-02-01T00:00:00.000+00:00',
            ' 2027-02-01T00:00:00.000Z ',
            'invalid-date'
        ];

        for (const effectiveAt of invalidDates) {

            expectValidationError(
                { effectiveAt },

                'effectiveAt',

                'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE'
            );
        }
    });

    test('VPLD-D03 — Rejects nonexistent calendar dates', () => {

        const invalidDates = [
            '2027-02-29T00:00:00.000Z',
            '2027-02-30T00:00:00.000Z',
            '2027-04-31T00:00:00.000Z',
            '2027-13-01T00:00:00.000Z',
            '2027-00-01T00:00:00.000Z',
            '2027-02-00T00:00:00.000Z'
        ];

        for (const effectiveAt of invalidDates) {

            expectValidationError(
                { effectiveAt },

                'effectiveAt',

                'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE'
            );
        }
    });

    test('VPLD-D04 — Rejects invalid time components', () => {

        const invalidDates = [
            '2027-02-01T24:00:00.000Z',
            '2027-02-01T25:00:00.000Z',
            '2027-02-01T00:60:00.000Z',
            '2027-02-01T00:00:60.000Z'
        ];

        for (const effectiveAt of invalidDates) {

            expectValidationError(
                { effectiveAt },

                'effectiveAt',

                'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE'
            );
        }
    });

    test('VPLD-D05 — Accepts valid leap year date', () => {

        const leapYearDate =
            '2028-02-29T00:00:00.000Z';

        const result = validatePublishLegalDocument(
            {
                effectiveAt: leapYearDate
            },
            createReferenceDate()
        );

        assert.equal(
            result.effectiveAt.toISOString(),
            leapYearDate
        );
    });
});

// ========================================
// E — SECURITY AND RESTRICTED FIELDS
// ========================================

describe('VPLD-E — Security and restricted fields', () => {

    test('VPLD-E01 — Rejects administrative properties', () => {

        const restrictedFields = [
            '_id',
            'type',
            'version',
            'status',
            'publishedAt',
            'archivedAt',
            'createdAt',
            'updatedAt',
            'translations',
            'requiresAcceptance',
            'requiresReacceptance',
            'applicableContexts',
            'defaultLanguage',
            'referenceDate',
            '__v'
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

    test('VPLD-E02 — Rejects MongoDB update operators', () => {

        for (const operator of ['$set', '$unset', '$inc']) {

            expectValidationError(
                {
                    [operator]: {
                        status: 'PUBLISHED'
                    }
                },

                'unknownFields',

                'INVALID_DATA'
            );
        }
    });

    test('VPLD-E03 — Rejects prototype-related properties', () => {

        const data = JSON.parse(
            '{"__proto__":{"polluted":true}}'
        );

        expectValidationError(
            data,

            'unknownFields',

            'INVALID_DATA'
        );

        assert.equal(
            Object.prototype.polluted,
            undefined
        );
    });
});

// ========================================
// F — SERVER REFERENCE DATE
// ========================================

describe('VPLD-F — Server reference date', () => {

    test('VPLD-F01 — Rejects invalid server reference dates', () => {

        const invalidDates = [
            null,
            '',
            REFERENCE_DATE,
            123,
            {},
            [],
            new Date('invalid')
        ];

        for (const referenceDate of invalidDates) {

            assert.throws(
                () => validatePublishLegalDocument(
                    {},
                    referenceDate
                ),

                TypeError
            );
        }
    });

    test('VPLD-F02 — Does not mutate server reference date', () => {

        const referenceDate = createReferenceDate();

        const originalTimestamp =
            referenceDate.getTime();

        validatePublishLegalDocument(
            {
                effectiveAt: FUTURE_DATE
            },
            referenceDate
        );

        assert.equal(
            referenceDate.getTime(),
            originalTimestamp
        );
    });

    test('VPLD-F03 — Does not mutate publication input', () => {

        const data = {
            effectiveAt: FUTURE_DATE
        };

        const originalData = structuredClone(data);

        validatePublishLegalDocument(
            data,
            createReferenceDate()
        );

        assert.deepEqual(
            data,
            originalData
        );
    });
});

// ========================================
// G — ERROR STRUCTURE AND I18N
// ========================================

describe('VPLD-G — Error structure and i18n', () => {

    test('VPLD-G01 — Accumulates multiple validation errors', () => {

        assert.throws(
            () => validatePublishLegalDocument(
                {
                    status: 'PUBLISHED',
                    effectiveAt: 'invalid'
                },
                createReferenceDate()
            ),

            error => {

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_DOCUMENT_DATA'
                );

                assert.ok(
                    error.details.unknownFields
                );

                assert.ok(
                    error.details.effectiveAt
                );

                return true;
            }
        );
    });

    test('VPLD-G02 — Includes invalid date format parameters', () => {

        assert.throws(
            () => validatePublishLegalDocument(
                {
                    effectiveAt: 'invalid'
                },
                createReferenceDate()
            ),

            error => {

                const fieldError =
                    error.details.effectiveAt;

                assert.equal(
                    fieldError.code,
                    'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE'
                );

                assert.equal(
                    typeof fieldError.message,
                    'string'
                );

                assert.deepEqual(
                    fieldError.params,
                    {
                        reason: 'INVALID_DATE_FORMAT',

                        format:
                            'YYYY-MM-DDTHH:mm:ss.sssZ'
                    }
                );

                return true;
            }
        );
    });

    test('VPLD-G03 — Includes minimum effective date parameters', () => {

        assert.throws(
            () => validatePublishLegalDocument(
                {
                    effectiveAt:
                        '2026-12-01T00:00:00.000Z'
                },
                createReferenceDate()
            ),

            error => {

                const fieldError =
                    error.details.effectiveAt;

                assert.deepEqual(
                    fieldError.params,
                    {
                        reason:
                            'EFFECTIVE_DATE_BEFORE_PUBLICATION',

                        minDate: REFERENCE_DATE
                    }
                );

                return true;
            }
        );
    });
});

// ========================================
// H — VALIDATOR AND MODEL COMPATIBILITY
// ========================================

describe('VPLD-H — Validator and model compatibility', () => {

    test('VPLD-H01 — Model accepts immediate publication dates', async () => {

        const document = createDocument();

        const publicationData =
            validatePublishLegalDocument(
                {},
                createReferenceDate()
            );

        document.set({
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            ...publicationData
        });

        await document.validate();

        assert.equal(
            document.status,
            LEGAL_DOCUMENT_STATUS.PUBLISHED
        );

        assert.equal(
            document.publishedAt.getTime(),
            document.effectiveAt.getTime()
        );
    });

    test('VPLD-H02 — Model accepts scheduled effective date', async () => {

        const document = createDocument();

        const publicationData =
            validatePublishLegalDocument(
                {
                    effectiveAt: FUTURE_DATE
                },
                createReferenceDate()
            );

        document.set({
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            ...publicationData
        });

        await document.validate();

        assert.equal(
            document.publishedAt.toISOString(),
            REFERENCE_DATE
        );

        assert.equal(
            document.effectiveAt.toISOString(),
            FUTURE_DATE
        );

        assert.ok(
            document.effectiveAt.getTime() >
            document.publishedAt.getTime()
        );
    });
});
