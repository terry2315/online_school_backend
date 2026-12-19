import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
    validateLegalAcceptances
} from '../../../../validators/legal/validateLegalAcceptances.js';

import {
    LEGAL_CONTEXTS
} from '../../../../constants/legal/legalContexts.constants.js';

import UserConsent from '../../../../models/legal/userConsent.model.js';

// ========================================
// TEST CONFIGURATION
// ========================================

const DOCUMENT_ID = '675e1c2f4a8b9c0d12345678';

const SECOND_DOCUMENT_ID = '675e1c2f4a8b9c0d12345679';

const USER_ID = '675e1c2f4a8b9c0d12345680';

// ========================================
// TEST DATA FACTORY
// ========================================

const createAcceptance = (overrides = {}) => ({

    documentId: DOCUMENT_ID,

    accepted: true,

    language: 'es',

    ...overrides
});

// ========================================
// MULTIPLE ACCEPTANCES FACTORY
// ========================================

const createAcceptances = (quantity) => {

    return Array.from(
        { length: quantity },

        (_, index) => createAcceptance({

            documentId: index
                .toString(16)
                .padStart(24, '0')
        })
    );
};

// ========================================
// ASSERT OPERATIONAL ERROR
// ========================================

const expectValidationError = (
    data,
    field,
    expectedCode
) => {

    assert.throws(
        () => validateLegalAcceptances(data),

        error => {

            assert.equal(error.name, 'AppError');

            assert.equal(error.isOperational, true);

            assert.equal(error.statusCode, 400);

            assert.equal(
                error.code,
                'INVALID_LEGAL_ACCEPTANCE_DATA'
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
// A — STRUCTURE AND LIMITS
// ========================================

describe('VLA-A — Structure and limits', () => {

    test('VLA-A01 — Accepts a valid acceptance array', () => {

        const data = [
            createAcceptance()
        ];

        const result = validateLegalAcceptances(data);

        assert.deepEqual(result, data);
    });

    test('VLA-A02 — Accepts an empty array structurally', () => {

        assert.deepEqual(
            validateLegalAcceptances([]),
            []
        );
    });

    test('VLA-A03 — Rejects invalid acceptance containers', () => {

        const invalidInputs = [
            undefined,
            null,
            {},
            'invalid',
            123,
            true,
            new Date()
        ];

        for (const input of invalidInputs) {

            expectValidationError(
                input,
                'legalAcceptances',
                'INVALID_LEGAL_ACCEPTANCE_DATA'
            );
        }
    });

    test('VLA-A04 — Rejects invalid array elements', () => {

        const invalidElements = [
            undefined,
            null,
            [],
            'invalid',
            123,
            true,
            new Date()
        ];

        for (const element of invalidElements) {

            expectValidationError(
                [element],

                'legalAcceptances.0',

                'INVALID_LEGAL_ACCEPTANCE_DATA'
            );
        }

        // Sparse arrays must also be rejected.

        expectValidationError(
            new Array(1),

            'legalAcceptances.0',

            'INVALID_LEGAL_ACCEPTANCE_DATA'
        );
    });

    test('VLA-A05 — Enforces maximum acceptance limit', () => {

        const validAcceptances = createAcceptances(50);

        const result = validateLegalAcceptances(
            validAcceptances
        );

        assert.equal(result.length, 50);

        assert.throws(
            () => validateLegalAcceptances(
                createAcceptances(51)
            ),

            error => {

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_ACCEPTANCE_DATA'
                );

                assert.deepEqual(
                    error.details.legalAcceptances.params,
                    {
                        reason: 'MAX_ACCEPTANCES_EXCEEDED',
                        max: 50
                    }
                );

                return true;
            }
        );
    });
});

// ========================================
// B — DOCUMENT IDENTIFIERS
// ========================================

describe('VLA-B — Document identifiers', () => {

    test('VLA-B01 — Accepts valid hexadecimal ObjectId', () => {

        const result = validateLegalAcceptances([
            createAcceptance()
        ]);

        assert.equal(
            result[0].documentId,
            DOCUMENT_ID
        );
    });

    test('VLA-B02 — Normalizes uppercase and whitespace', () => {

        const result = validateLegalAcceptances([

            createAcceptance({

                documentId: ` ${DOCUMENT_ID.toUpperCase()} `
            })
        ]);

        assert.equal(
            result[0].documentId,
            DOCUMENT_ID
        );
    });

    test('VLA-B03 — Rejects missing document identifiers', () => {

        const missingValues = [
            undefined,
            null,
            '',
            '   '
        ];

        for (const documentId of missingValues) {

            expectValidationError(

                [
                    createAcceptance({ documentId })
                ],

                'legalAcceptances.0.documentId',

                'REQUIRED_FIELD'
            );
        }
    });

    test('VLA-B04 — Rejects malformed document identifiers', () => {

        const invalidIds = [
            'a'.repeat(23),
            'a'.repeat(25),
            'z'.repeat(24),
            'invalid-id',
            123,
            true,
            {},
            [],
            { $ne: null }
        ];

        for (const documentId of invalidIds) {

            expectValidationError(

                [
                    createAcceptance({ documentId })
                ],

                'legalAcceptances.0.documentId',

                'INVALID_LEGAL_ACCEPTANCE_DATA'
            );
        }
    });
});

// ========================================
// C — EXPLICIT ACCEPTANCE
// ========================================

describe('VLA-C — Explicit acceptance', () => {

    test('VLA-C01 — Accepts explicit boolean true', () => {

        const result = validateLegalAcceptances([
            createAcceptance({
                accepted: true
            })
        ]);

        assert.equal(
            result[0].accepted,
            true
        );
    });

    test('VLA-C02 — Rejects missing or declined acceptance', () => {

        for (const accepted of [undefined, false]) {

            expectValidationError(

                [
                    createAcceptance({ accepted })
                ],

                'legalAcceptances.0.accepted',

                'LEGAL_ACCEPTANCE_REQUIRED'
            );
        }

        const acceptance = createAcceptance();

        delete acceptance.accepted;

        expectValidationError(
            [acceptance],

            'legalAcceptances.0.accepted',

            'LEGAL_ACCEPTANCE_REQUIRED'
        );
    });

    test('VLA-C03 — Rejects non-boolean acceptance values', () => {

        const invalidValues = [
            'true',
            'false',
            'yes',
            1,
            0,
            null,
            {},
            []
        ];

        for (const accepted of invalidValues) {

            expectValidationError(

                [
                    createAcceptance({ accepted })
                ],

                'legalAcceptances.0.accepted',

                'INVALID_LEGAL_ACCEPTANCE_DATA'
            );
        }
    });
});

// ========================================
// D — LANGUAGE VALIDATION
// ========================================

describe('VLA-D — Language validation', () => {

    test('VLA-D01 — Accepts and normalizes valid language codes', () => {

        const cases = [
            ['es', 'es'],
            [' ES ', 'es'],
            ['en', 'en'],
            ['PT-BR', 'pt-br'],
            [' EN-US ', 'en-us']
        ];

        for (const [input, expected] of cases) {

            const result = validateLegalAcceptances([

                createAcceptance({
                    language: input
                })
            ]);

            assert.equal(
                result[0].language,
                expected
            );
        }
    });

    test('VLA-D02 — Rejects missing language values', () => {

        const missingValues = [
            undefined,
            null,
            '',
            '   '
        ];

        for (const language of missingValues) {

            expectValidationError(

                [
                    createAcceptance({ language })
                ],

                'legalAcceptances.0.language',

                'REQUIRED_FIELD'
            );
        }
    });

    test('VLA-D03 — Rejects invalid language formats', () => {

        const invalidLanguages = [
            '123',
            'e',
            'spanish',
            'en_US',
            'es!',
            '$es',
            'es.test',
            123,
            true,
            {},
            []
        ];

        for (const language of invalidLanguages) {

            expectValidationError(

                [
                    createAcceptance({ language })
                ],

                'legalAcceptances.0.language',

                'INVALID_LEGAL_DOCUMENT_LANGUAGE'
            );
        }
    });
});

// ========================================
// E — DUPLICATED ACCEPTANCES
// ========================================

describe('VLA-E — Duplicated acceptances', () => {

    test('VLA-E01 — Accepts multiple distinct documents', () => {

        const data = [
            createAcceptance(),

            createAcceptance({
                documentId: SECOND_DOCUMENT_ID,
                language: 'en'
            })
        ];

        const result = validateLegalAcceptances(data);

        assert.deepEqual(result, data);

        assert.equal(result.length, 2);
    });

    test('VLA-E02 — Rejects duplicated document identifiers', () => {

        expectValidationError(

            [
                createAcceptance(),
                createAcceptance()
            ],

            'legalAcceptances.1.documentId',

            'DUPLICATE_LEGAL_ACCEPTANCE'
        );
    });

    test('VLA-E03 — Detects duplicates after normalization', () => {

        assert.throws(
            () => validateLegalAcceptances([

                createAcceptance(),

                createAcceptance({

                    documentId:
                        ` ${DOCUMENT_ID.toUpperCase()} `,

                    language: 'en'
                })
            ]),

            error => {

                const fieldError =
                    error.details[
                        'legalAcceptances.1.documentId'
                    ];

                assert.equal(
                    fieldError.code,

                    'DUPLICATE_LEGAL_ACCEPTANCE'
                );

                assert.deepEqual(
                    fieldError.params,
                    {
                        documentId: DOCUMENT_ID
                    }
                );

                return true;
            }
        );
    });
});

// ========================================
// F — SECURITY AND RESTRICTED FIELDS
// ========================================

describe('VLA-F — Security and restricted fields', () => {

    test('VLA-F01 — Rejects server-controlled properties', () => {

        const restrictedFields = [
            '_id',
            'user',
            'userId',
            'document',
            'context',
            'acceptedAt',
            'createdAt',
            'updatedAt',
            'version',
            'status',
            '__v'
        ];

        for (const field of restrictedFields) {

            expectValidationError(

                [
                    createAcceptance({

                        [field]: 'unauthorized'
                    })
                ],

                'legalAcceptances.0.unknownFields',

                'INVALID_LEGAL_ACCEPTANCE_DATA'
            );
        }
    });

    test('VLA-F02 — Rejects operators and prototype-related properties', () => {

        const invalidAcceptances = [

            createAcceptance({
                $set: {
                    accepted: true
                }
            }),

            createAcceptance({
                constructor: {
                    prototype: {
                        polluted: true
                    }
                }
            }),

            JSON.parse(`{
                "documentId": "${DOCUMENT_ID}",
                "accepted": true,
                "language": "es",
                "__proto__": {
                    "polluted": true
                }
            }`)
        ];

        for (const acceptance of invalidAcceptances) {

            expectValidationError(
                [acceptance],

                'legalAcceptances.0.unknownFields',

                'INVALID_LEGAL_ACCEPTANCE_DATA'
            );
        }

        assert.equal(
            Object.prototype.polluted,
            undefined
        );
    });

    test('VLA-F03 — Returns only authorized acceptance fields', () => {

        const result = validateLegalAcceptances([
            createAcceptance()
        ]);

        assert.deepEqual(
            Object.keys(result[0]).sort(),

            [
                'documentId',
                'accepted',
                'language'
            ].sort()
        );
    });
});

// ========================================
// G — DATA INTEGRITY AND ERROR STRUCTURE
// ========================================

describe('VLA-G — Data integrity and error structure', () => {

    test('VLA-G01 — Does not mutate original acceptance data', () => {

        const data = [

            createAcceptance({

                documentId: DOCUMENT_ID.toUpperCase(),

                language: ' ES '
            })
        ];

        const originalData = structuredClone(data);

        const result = validateLegalAcceptances(data);

        assert.deepEqual(data, originalData);

        assert.notEqual(result, data);

        assert.notEqual(result[0], data[0]);

        assert.equal(
            result[0].documentId,
            DOCUMENT_ID
        );

        assert.equal(
            result[0].language,
            'es'
        );
    });

    test('VLA-G02 — Accumulates errors across multiple acceptances', () => {

        assert.throws(
            () => validateLegalAcceptances([

                createAcceptance({
                    documentId: 'invalid',
                    accepted: false,
                    language: '123'
                }),

                createAcceptance({
                    language: ''
                })
            ]),

            error => {

                assert.equal(
                    error.code,

                    'INVALID_LEGAL_ACCEPTANCE_DATA'
                );

                const expectedFields = [
                    'legalAcceptances.0.documentId',
                    'legalAcceptances.0.accepted',
                    'legalAcceptances.0.language',
                    'legalAcceptances.1.language'
                ];

                assert.deepEqual(

                    Object.keys(error.details).sort(),

                    expectedFields.sort()
                );

                return true;
            }
        );
    });

    test('VLA-G03 — Preserves structured field errors and parameters', () => {

        assert.throws(
            () => validateLegalAcceptances([

                createAcceptance({
                    documentId: 'invalid',
                    accepted: 'true',
                    language: null
                })
            ]),

            error => {

                assert.equal(error.name, 'AppError');

                assert.equal(error.statusCode, 400);

                assert.equal(error.isOperational, true);

                const documentError =
                    error.details[
                        'legalAcceptances.0.documentId'
                    ];

                const acceptanceError =
                    error.details[
                        'legalAcceptances.0.accepted'
                    ];

                const languageError =
                    error.details[
                        'legalAcceptances.0.language'
                    ];

                assert.deepEqual(
                    documentError.params,
                    {
                        reason: 'INVALID_DOCUMENT_ID'
                    }
                );

                assert.deepEqual(
                    acceptanceError.params,
                    {
                        reason: 'INVALID_ACCEPTANCE_VALUE'
                    }
                );

                assert.deepEqual(
                    languageError.params,
                    {
                        field: 'language'
                    }
                );

                for (
                    const fieldError of Object.values(
                        error.details
                    )
                ) {

                    assert.equal(
                        typeof fieldError.code,
                        'string'
                    );

                    assert.equal(
                        typeof fieldError.message,
                        'string'
                    );

                    assert.equal(
                        typeof fieldError.params,
                        'object'
                    );
                }

                return true;
            }
        );
    });
});

// ========================================
// H — VALIDATOR AND MODEL COMPATIBILITY
// ========================================

describe('VLA-H — Validator and model compatibility', () => {

    test('VLA-H01 — Model accepts normalized consent data', async () => {

        const [acceptance] =
            validateLegalAcceptances([

                createAcceptance({

                    documentId: DOCUMENT_ID.toUpperCase(),

                    language: ' ES '
                })
            ]);

        const acceptedAt = new Date(
            '2027-01-01T00:00:00.000Z'
        );

        const consent = new UserConsent({

            user: USER_ID,

            document: acceptance.documentId,

            context: LEGAL_CONTEXTS.REGISTRATION,

            acceptedAt,

            language: acceptance.language
        });

        await consent.validate();

        assert.equal(
            consent.user.toString(),
            USER_ID
        );

        assert.equal(
            consent.document.toString(),
            DOCUMENT_ID
        );

        assert.equal(
            consent.language,
            'es'
        );

        assert.equal(
            consent.context,
            LEGAL_CONTEXTS.REGISTRATION
        );

        assert.equal(
            consent.acceptedAt.toISOString(),
            acceptedAt.toISOString()
        );

        assert.equal(
            Object.hasOwn(
                consent.toObject(),
                'accepted'
            ),
            false
        );
    });
});