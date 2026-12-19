import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
    validateUpdateLegalDocument
} from '../../../../validators/legal/validateUpdateLegalDocument.js';

import {
    validateCreateLegalDocument
} from '../../../../validators/legal/validateCreateLegalDocument.js';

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
// TEST DATA FACTORY
// ========================================

const createCurrentDocument = (overrides = {}) => ({
    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,

    version: '1.0.0',

    status: LEGAL_DOCUMENT_STATUS.DRAFT,

    translations: {
        es: {
            title: 'Términos y Condiciones',
            content: 'Contenido legal en español.'
        },

        en: {
            title: 'Terms and Conditions',
            content: 'Legal content in English.'
        }
    },

    defaultLanguage: 'es',

    requiresAcceptance: true,

    requiresReacceptance: false,

    applicableContexts: [
        LEGAL_CONTEXTS.REGISTRATION
    ],

    ...overrides
});

// ========================================
// ASSERT VALIDATION ERROR
// ========================================

const expectValidationError = (
    updateData,
    currentDocument,
    field,
    expectedCode
) => {

    assert.throws(
        () => validateUpdateLegalDocument(
            updateData,
            currentDocument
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

describe('VULD-A — Structural validation', () => {

    test('VULD-A01 — Accepts valid update object', () => {

        const result = validateUpdateLegalDocument(
            {
                requiresReacceptance: true
            },
            createCurrentDocument()
        );

        assert.deepEqual(result, {
            requiresReacceptance: true
        });
    });

    test('VULD-A02 — Rejects invalid input objects', () => {

        const invalidInputs = [
            undefined,
            null,
            [],
            'invalid',
            123,
            true,
            new Date()
        ];

        for (const input of invalidInputs) {

            expectValidationError(
                input,
                createCurrentDocument()
            );
        }
    });

    test('VULD-A03 — Rejects empty update', () => {

        expectValidationError(
            {},
            createCurrentDocument(),
            'updateData',
            'INVALID_DATA'
        );
    });

    test('VULD-A04 — Rejects explicitly undefined properties', () => {

        const fields = [
            'translations',
            'defaultLanguage',
            'requiresAcceptance',
            'requiresReacceptance',
            'applicableContexts'
        ];

        for (const field of fields) {

            expectValidationError(
                {
                    [field]: undefined
                },
                createCurrentDocument(),
                field,
                'INVALID_DATA'
            );
        }
    });

    test('VULD-A05 — Rejects unknown properties', () => {

        expectValidationError(
            {
                description: 'Unauthorized property'
            },
            createCurrentDocument(),
            'unknownFields',
            'INVALID_DATA'
        );
    });
});

// ========================================
// B — PARTIAL UPDATES
// ========================================

describe('VULD-B — Partial updates', () => {

    test('VULD-B01 — Returns only requested fields', () => {

        const result = validateUpdateLegalDocument(
            {
                defaultLanguage: 'en'
            },
            createCurrentDocument()
        );

        assert.deepEqual(result, {
            defaultLanguage: 'en'
        });
    });

    test('VULD-B02 — Supports multiple updated fields', () => {

        const result = validateUpdateLegalDocument(
            {
                defaultLanguage: 'en',
                requiresReacceptance: true
            },
            createCurrentDocument()
        );

        assert.deepEqual(result, {
            defaultLanguage: 'en',
            requiresReacceptance: true
        });
    });

    test('VULD-B03 — Preserves omitted acceptance policy', () => {

        const result = validateUpdateLegalDocument(
            {
                requiresReacceptance: true
            },
            createCurrentDocument({
                requiresAcceptance: true
            })
        );

        assert.deepEqual(result, {
            requiresReacceptance: true
        });

        assert.equal(
            Object.hasOwn(result, 'requiresAcceptance'),
            false
        );
    });

    test('VULD-B04 — Accepts false as explicit update value', () => {

        const result = validateUpdateLegalDocument(
            {
                requiresAcceptance: false
            },
            createCurrentDocument()
        );

        assert.deepEqual(result, {
            requiresAcceptance: false
        });
    });

    test('VULD-B05 — Accepts unchanged valid value', () => {

        const result = validateUpdateLegalDocument(
            {
                defaultLanguage: 'es'
            },
            createCurrentDocument()
        );

        assert.deepEqual(result, {
            defaultLanguage: 'es'
        });
    });
});

// ========================================
// C — TRANSLATIONS AND LANGUAGES
// ========================================

describe('VULD-C — Translations and languages', () => {

    test('VULD-C01 — Replaces complete translations object', () => {

        const result = validateUpdateLegalDocument(
            {
                translations: {
                    es: {
                        title: 'Nuevos términos',
                        content: 'Nuevo contenido legal.'
                    }
                }
            },
            createCurrentDocument()
        );

        assert.deepEqual(
            Object.keys(result.translations),
            ['es']
        );

        assert.equal(
            result.translations.es.title,
            'Nuevos términos'
        );
    });

    test('VULD-C02 — Normalizes updated translations', () => {

        const result = validateUpdateLegalDocument(
            {
                translations: {
                    ES: {
                        title: ' Términos actualizados ',
                        content: ' Contenido actualizado. '
                    }
                }
            },
            createCurrentDocument()
        );

        assert.deepEqual(result.translations, {
            es: {
                title: 'Términos actualizados',
                content: 'Contenido actualizado.'
            }
        });
    });

    test('VULD-C03 — Rejects removal of current default language', () => {

        expectValidationError(
            {
                translations: {
                    en: {
                        title: 'New terms',
                        content: 'Updated legal content.'
                    }
                }
            },
            createCurrentDocument(),
            'defaultLanguage',
            'INVALID_LEGAL_DOCUMENT_LANGUAGE'
        );
    });

    test('VULD-C04 — Allows replacing translations and default language together', () => {

        const result = validateUpdateLegalDocument(
            {
                defaultLanguage: ' PT-BR ',

                translations: {
                    'PT-BR': {
                        title: 'Termos legais',
                        content: 'Conteúdo jurídico.'
                    }
                }
            },
            createCurrentDocument()
        );

        assert.equal(
            result.defaultLanguage,
            'pt-br'
        );

        assert.ok(
            result.translations['pt-br']
        );
    });

    test('VULD-C05 — Rejects unavailable default language', () => {

        expectValidationError(
            {
                defaultLanguage: 'pt'
            },
            createCurrentDocument(),
            'defaultLanguage',
            'INVALID_LEGAL_DOCUMENT_LANGUAGE'
        );
    });

    test('VULD-C06 — Rejects invalid translation content', () => {

        expectValidationError(
            {
                translations: {
                    es: {
                        title: 'Términos legales',
                        content: '   '
                    }
                }
            },
            createCurrentDocument(),
            'translations.es.content',
            'REQUIRED_FIELD'
        );
    });
});

// ========================================
// D — ACCEPTANCE POLICIES
// ========================================

describe('VULD-D — Acceptance policies', () => {

    test('VULD-D01 — Enables reacceptance when acceptance is required', () => {

        const result = validateUpdateLegalDocument(
            {
                requiresReacceptance: true
            },
            createCurrentDocument()
        );

        assert.equal(
            result.requiresReacceptance,
            true
        );
    });

    test('VULD-D02 — Rejects reacceptance without existing acceptance', () => {

        expectValidationError(
            {
                requiresReacceptance: true
            },
            createCurrentDocument({
                requiresAcceptance: false
            }),
            'requiresReacceptance',
            'INVALID_DATA'
        );
    });

    test('VULD-D03 — Rejects disabling acceptance while reacceptance remains enabled', () => {

        expectValidationError(
            {
                requiresAcceptance: false
            },
            createCurrentDocument({
                requiresReacceptance: true
            }),
            'requiresReacceptance',
            'INVALID_DATA'
        );
    });

    test('VULD-D04 — Allows disabling both acceptance policies', () => {

        const result = validateUpdateLegalDocument(
            {
                requiresAcceptance: false,
                requiresReacceptance: false
            },
            createCurrentDocument({
                requiresReacceptance: true
            })
        );

        assert.deepEqual(result, {
            requiresAcceptance: false,
            requiresReacceptance: false
        });
    });

    test('VULD-D05 — Rejects non-boolean policy values', () => {

        const invalidValues = [
            'true',
            'false',
            1,
            0,
            null,
            {},
            []
        ];

        for (const value of invalidValues) {

            for (const field of [
                'requiresAcceptance',
                'requiresReacceptance'
            ]) {

                expectValidationError(
                    {
                        [field]: value
                    },
                    createCurrentDocument(),
                    field,
                    'INVALID_DATA'
                );
            }
        }
    });
});

// ========================================
// E — LEGAL CONTEXTS
// ========================================

describe('VULD-E — Legal contexts', () => {

    test('VULD-E01 — Replaces applicable contexts', () => {

        const contexts = [
            LEGAL_CONTEXTS.REGISTRATION,
            LEGAL_CONTEXTS.COMMUNITY
        ];

        const result = validateUpdateLegalDocument(
            {
                applicableContexts: contexts
            },
            createCurrentDocument()
        );

        assert.deepEqual(
            result.applicableContexts,
            contexts
        );

        assert.notEqual(
            result.applicableContexts,
            contexts
        );
    });

    test('VULD-E02 — Rejects empty contexts with mandatory acceptance', () => {

        expectValidationError(
            {
                applicableContexts: []
            },
            createCurrentDocument(),
            'applicableContexts',
            'INVALID_LEGAL_CONTEXT'
        );
    });

    test('VULD-E03 — Allows empty contexts for informational documents', () => {

        const result = validateUpdateLegalDocument(
            {
                requiresAcceptance: false,
                applicableContexts: []
            },
            createCurrentDocument()
        );

        assert.deepEqual(result, {
            requiresAcceptance: false,
            applicableContexts: []
        });
    });

    test('VULD-E04 — Rejects invalid or duplicated contexts', () => {

        const invalidContexts = [
            null,

            'REGISTRATION',

            ['UNKNOWN_CONTEXT'],

            [
                LEGAL_CONTEXTS.REGISTRATION,
                LEGAL_CONTEXTS.REGISTRATION
            ]
        ];

        for (const applicableContexts of invalidContexts) {

            expectValidationError(
                {
                    applicableContexts
                },
                createCurrentDocument(),
                'applicableContexts',
                'INVALID_LEGAL_CONTEXT'
            );
        }
    });
});

// ========================================
// F — SECURITY
// ========================================

describe('VULD-F — Security and restricted fields', () => {

    test('VULD-F01 — Rejects immutable and administrative properties', () => {

        const restrictedFields = [
            '_id',
            'type',
            'version',
            'status',
            'publishedAt',
            'effectiveAt',
            'archivedAt',
            'createdAt',
            'updatedAt',
            '__v'
        ];

        for (const field of restrictedFields) {

            expectValidationError(
                {
                    [field]: 'unauthorized'
                },
                createCurrentDocument(),
                'unknownFields',
                'INVALID_DATA'
            );
        }
    });

    test('VULD-F02 — Rejects MongoDB update operators', () => {

        for (const operator of ['$set', '$unset', '$inc']) {

            expectValidationError(
                {
                    [operator]: {
                        requiresAcceptance: false
                    }
                },
                createCurrentDocument(),
                'unknownFields',
                'INVALID_DATA'
            );
        }
    });

    test('VULD-F03 — Rejects prototype-related properties', () => {

        const updateData = JSON.parse(
            '{"__proto__":{"polluted":true}}'
        );

        expectValidationError(
            updateData,
            createCurrentDocument(),
            'unknownFields',
            'INVALID_DATA'
        );

        assert.equal(
            Object.prototype.polluted,
            undefined
        );
    });

    test('VULD-F04 — Rejects unauthorized translation properties', () => {

        expectValidationError(
            {
                translations: {
                    es: {
                        title: 'Términos legales',
                        content: 'Contenido legal.',
                        status: 'PUBLISHED'
                    }
                }
            },
            createCurrentDocument(),
            'translations.es.unknownFields',
            'INVALID_DATA'
        );
    });
});

// ========================================
// G — CURRENT DOCUMENT AND MONGOOSE
// ========================================

describe('VULD-G — Current document compatibility', () => {

    test('VULD-G01 — Rejects missing or invalid current document', () => {

        const invalidDocuments = [
            undefined,
            null,
            [],
            123,
            'invalid'
        ];

        for (const currentDocument of invalidDocuments) {

            assert.throws(
                () => validateUpdateLegalDocument(
                    {
                        requiresReacceptance: true
                    },
                    currentDocument
                ),
                TypeError
            );
        }
    });

    test('VULD-G02 — Rejects invalid current translation container', () => {

        assert.throws(
            () => validateUpdateLegalDocument(
                {
                    requiresReacceptance: true
                },
                createCurrentDocument({
                    translations: null
                })
            ),
            TypeError
        );
    });

    test('VULD-G03 — Accepts current translations stored as Map', () => {

        const currentDocument = createCurrentDocument({
            translations: new Map([
                [
                    'es',
                    {
                        title: 'Términos legales',
                        content: 'Contenido legal.'
                    }
                ]
            ])
        });

        const result = validateUpdateLegalDocument(
            {
                requiresReacceptance: true
            },
            currentDocument
        );

        assert.deepEqual(result, {
            requiresReacceptance: true
        });
    });

    test('VULD-G04 — Accepts hydrated Mongoose document', async () => {

        const currentDocument = new LegalDocument(
            createCurrentDocument()
        );

        await currentDocument.validate();

        const result = validateUpdateLegalDocument(
            {
                defaultLanguage: 'en',
                requiresReacceptance: true
            },
            currentDocument
        );

        assert.deepEqual(result, {
            defaultLanguage: 'en',
            requiresReacceptance: true
        });

        assert.equal(
            currentDocument.defaultLanguage,
            'es'
        );

        assert.equal(
            currentDocument.requiresReacceptance,
            false
        );
    });

    test('VULD-G05 — Model accepts normalized update', async () => {

        const currentData = createCurrentDocument();

        delete currentData.status;

        const document = new LegalDocument(
            validateCreateLegalDocument(currentData)
        );

        const updateData = validateUpdateLegalDocument(
            {
                defaultLanguage: ' EN ',
                requiresReacceptance: true,

                applicableContexts: [
                    LEGAL_CONTEXTS.REGISTRATION,
                    LEGAL_CONTEXTS.COMMUNITY
                ]
            },
            document
        );

        document.set(updateData);

        await document.validate();

        assert.equal(
            document.defaultLanguage,
            'en'
        );

        assert.equal(
            document.requiresReacceptance,
            true
        );

        assert.equal(
            document.applicableContexts.length,
            2
        );

        assert.equal(
            document.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });
});

// ========================================
// H — DATA INTEGRITY AND ERROR STRUCTURE
// ========================================

describe('VULD-H — Data integrity and error structure', () => {

    test('VULD-H01 — Does not mutate update data or current document', () => {

        const currentDocument = createCurrentDocument();

        const updateData = {
            translations: {
                ES: {
                    title: ' Nuevos términos ',
                    content: ' Nuevo contenido. '
                }
            }
        };

        const originalDocument = structuredClone(
            currentDocument
        );

        const originalUpdate = structuredClone(
            updateData
        );

        const result = validateUpdateLegalDocument(
            updateData,
            currentDocument
        );

        assert.deepEqual(
            currentDocument,
            originalDocument
        );

        assert.deepEqual(
            updateData,
            originalUpdate
        );

        assert.notEqual(
            result.translations,
            updateData.translations
        );
    });

    test('VULD-H02 — Accumulates multiple validation errors', () => {

        assert.throws(
            () => validateUpdateLegalDocument(
                {
                    defaultLanguage: '123',
                    requiresAcceptance: 'true',
                    requiresReacceptance: 1
                },
                createCurrentDocument()
            ),

            error => {

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_DOCUMENT_DATA'
                );

                assert.ok(
                    error.details.defaultLanguage
                );

                assert.ok(
                    error.details.requiresAcceptance
                );

                assert.ok(
                    error.details.requiresReacceptance
                );

                return true;
            }
        );
    });

    test('VULD-H03 — Preserves structured field errors and parameters', () => {

        assert.throws(
            () => validateUpdateLegalDocument(
                {
                    requiresReacceptance: true
                },
                createCurrentDocument({
                    requiresAcceptance: false
                })
            ),

            error => {

                const fieldError =
                    error.details.requiresReacceptance;

                assert.equal(
                    fieldError.code,
                    'INVALID_DATA'
                );

                assert.equal(
                    typeof fieldError.message,
                    'string'
                );

                assert.deepEqual(
                    fieldError.params,
                    {
                        reason: 'REACCEPTANCE_REQUIRES_ACCEPTANCE'
                    }
                );

                return true;
            }
        );
    });
});