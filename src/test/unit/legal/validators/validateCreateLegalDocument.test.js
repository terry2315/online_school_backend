import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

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

const createValidData = (overrides = {}) => ({
    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,

    version: '1.0.0',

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
// ASSERT OPERATIONAL ERROR
// ========================================

const expectValidationError = (
    data,
    field,
    expectedCode
) => {

    assert.throws(
        () => validateCreateLegalDocument(data),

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
// A — INPUT VALIDATION
// ========================================

describe('VCLD-A — Input validation', () => {

    test('VCLD-A01 — Accepts valid document data', () => {

        const result = validateCreateLegalDocument(
            createValidData()
        );

        assert.equal(
            result.type,
            LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
        );

        assert.equal(result.version, '1.0.0');

        assert.equal(
            result.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });

    test('VCLD-A02 — Rejects invalid input objects', () => {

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

    test('VCLD-A03 — Rejects empty input object', () => {

        assert.throws(
            () => validateCreateLegalDocument({}),

            error => {

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_DOCUMENT_DATA'
                );

                assert.equal(
                    error.details.type.code,
                    'REQUIRED_FIELD'
                );

                assert.equal(
                    error.details.version.code,
                    'REQUIRED_FIELD'
                );

                assert.equal(
                    error.details.translations.code,
                    'REQUIRED_FIELD'
                );

                return true;
            }
        );
    });

    test('VCLD-A04 — Applies default values', () => {

        const result = validateCreateLegalDocument({
            type: LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY,
            version: '1.0.0',

            translations: {
                es: {
                    title: 'Política de Privacidad',
                    content: 'Contenido informativo.'
                }
            }
        });

        assert.equal(result.defaultLanguage, 'es');

        assert.equal(result.requiresAcceptance, false);

        assert.equal(result.requiresReacceptance, false);

        assert.deepEqual(result.applicableContexts, []);

        assert.equal(
            result.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });
});

// ========================================
// B — IDENTIFICATION AND VERSION
// ========================================

describe('VCLD-B — Identification and version', () => {

    test('VCLD-B01 — Accepts every legal document type', () => {

        for (
            const type of Object.values(LEGAL_DOCUMENT_TYPES)
        ) {

            const result = validateCreateLegalDocument(
                createValidData({ type })
            );

            assert.equal(result.type, type);
        }
    });

    test('VCLD-B02 — Rejects missing document type', () => {

        expectValidationError(
            createValidData({ type: undefined }),
            'type',
            'REQUIRED_FIELD'
        );
    });

    test('VCLD-B03 — Rejects invalid document types', () => {

        for (const type of ['UNKNOWN', 123, {}, true]) {

            expectValidationError(
                createValidData({ type }),
                'type',
                'INVALID_LEGAL_DOCUMENT_TYPE'
            );
        }
    });

    test('VCLD-B04 — Rejects missing version', () => {

        expectValidationError(
            createValidData({ version: '' }),
            'version',
            'REQUIRED_FIELD'
        );
    });

    test('VCLD-B05 — Rejects invalid versions', () => {

        const invalidVersions = [
            '1',
            '1.0',
            '1.0.0.0',
            'v1.0.0',
            '1.a.0',
            '-1.0.0',
            100,
            true
        ];

        for (const version of invalidVersions) {

            expectValidationError(
                createValidData({ version }),
                'version',
                'INVALID_LEGAL_DOCUMENT_VERSION'
            );
        }
    });

    test('VCLD-B06 — Normalizes type and version', () => {

        const result = validateCreateLegalDocument(
            createValidData({
                type: ' TERMS_AND_CONDITIONS ',
                version: ' 10.20.30 '
            })
        );

        assert.equal(
            result.type,
            LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
        );

        assert.equal(result.version, '10.20.30');
    });
});

// ========================================
// C — TRANSLATIONS AND LANGUAGES
// ========================================

describe('VCLD-C — Translations and languages', () => {

    test('VCLD-C01 — Preserves multiple translations', () => {

        const result = validateCreateLegalDocument(
            createValidData()
        );

        assert.ok(result.translations.es);

        assert.ok(result.translations.en);
    });

    test('VCLD-C02 — Rejects missing translations', () => {

        expectValidationError(
            createValidData({ translations: undefined }),
            'translations',
            'REQUIRED_FIELD'
        );
    });

    test('VCLD-C03 — Rejects invalid translation containers', () => {

        for (const translations of [{}, [], 'invalid', 123]) {

            expectValidationError(
                createValidData({ translations }),
                'translations',
                'INVALID_LEGAL_DOCUMENT_DATA'
            );
        }
    });

    test('VCLD-C04 — Normalizes translation language keys', () => {

        const result = validateCreateLegalDocument(
            createValidData({

                defaultLanguage: ' ES ',

                translations: {
                    ES: {
                        title: ' Términos legales ',
                        content: ' Contenido legal. '
                    },

                    'PT-BR': {
                        title: 'Termos legais',
                        content: 'Conteúdo jurídico.'
                    }
                }
            })
        );

        assert.equal(result.defaultLanguage, 'es');

        assert.deepEqual(
            Object.keys(result.translations),
            ['es', 'pt-br']
        );

        assert.equal(
            result.translations.es.title,
            'Términos legales'
        );

        assert.equal(
            result.translations.es.content,
            'Contenido legal.'
        );
    });

    test('VCLD-C05 — Rejects invalid language keys', () => {

        const data = createValidData();

        data.translations['123'] = {
            title: 'Invalid language',
            content: 'Invalid content.'
        };

        expectValidationError(
            data,
            'translations.123',
            'INVALID_LEGAL_DOCUMENT_LANGUAGE'
        );
    });

    test('VCLD-C06 — Rejects duplicated normalized languages', () => {

        const data = createValidData();

        data.translations.ES = {
            title: 'Duplicate translation',
            content: 'Duplicate content.'
        };

        expectValidationError(
            data,
            'translations.ES',
            'INVALID_DATA'
        );
    });

    test('VCLD-C07 — Rejects invalid translation objects', () => {

        for (const translation of [null, [], 'invalid', 123]) {

            const data = createValidData();

            data.translations.es = translation;

            expectValidationError(
                data,
                'translations.es',
                'INVALID_LEGAL_DOCUMENT_DATA'
            );
        }
    });

    test('VCLD-C08 — Rejects missing translation title', () => {

        const data = createValidData();

        delete data.translations.es.title;

        expectValidationError(
            data,
            'translations.es.title',
            'REQUIRED_FIELD'
        );
    });

    test('VCLD-C09 — Rejects invalid title lengths and types', () => {

        for (const title of ['ab', 'a'.repeat(201), 123]) {

            const data = createValidData();

            data.translations.es.title = title;

            expectValidationError(
                data,
                'translations.es.title',
                'INVALID_DATA'
            );
        }
    });

    test('VCLD-C10 — Accepts title length boundaries', () => {

        for (const title of ['abc', 'a'.repeat(200)]) {

            const data = createValidData();

            data.translations.es.title = title;

            const result = validateCreateLegalDocument(data);

            assert.equal(
                result.translations.es.title,
                title
            );
        }
    });

    test('VCLD-C11 — Rejects missing or empty content', () => {

        for (const content of [undefined, null, '', '   ']) {

            const data = createValidData();

            data.translations.es.content = content;

            expectValidationError(
                data,
                'translations.es.content',
                'REQUIRED_FIELD'
            );
        }
    });

    test('VCLD-C12 — Rejects non-string content', () => {

        for (const content of [123, true, {}, []]) {

            const data = createValidData();

            data.translations.es.content = content;

            expectValidationError(
                data,
                'translations.es.content',
                'INVALID_DATA'
            );
        }
    });

    test('VCLD-C13 — Rejects unavailable default language', () => {

        expectValidationError(
            createValidData({ defaultLanguage: 'pt' }),
            'defaultLanguage',
            'INVALID_LEGAL_DOCUMENT_LANGUAGE'
        );
    });

    test('VCLD-C14 — Rejects invalid default languages', () => {

        for (
            const defaultLanguage of [
                '',
                null,
                123,
                {},
                '123'
            ]
        ) {

            expectValidationError(
                createValidData({ defaultLanguage }),
                'defaultLanguage',
                'INVALID_LEGAL_DOCUMENT_LANGUAGE'
            );
        }
    });
});

// ========================================
// D — ACCEPTANCE POLICIES
// ========================================

describe('VCLD-D — Acceptance policies', () => {

    test('VCLD-D01 — Accepts mandatory acceptance', () => {

        const result = validateCreateLegalDocument(
            createValidData()
        );

        assert.equal(result.requiresAcceptance, true);
    });

    test('VCLD-D02 — Accepts informational documents', () => {

        const result = validateCreateLegalDocument(
            createValidData({
                requiresAcceptance: false,
                requiresReacceptance: false,
                applicableContexts: []
            })
        );

        assert.equal(result.requiresAcceptance, false);

        assert.deepEqual(result.applicableContexts, []);
    });

    test('VCLD-D03 — Accepts mandatory reacceptance', () => {

        const result = validateCreateLegalDocument(
            createValidData({
                requiresAcceptance: true,
                requiresReacceptance: true
            })
        );

        assert.equal(result.requiresReacceptance, true);
    });

    test('VCLD-D04 — Rejects non-boolean acceptance policies', () => {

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

            expectValidationError(
                createValidData({
                    requiresAcceptance: value
                }),
                'requiresAcceptance',
                'INVALID_DATA'
            );

            expectValidationError(
                createValidData({
                    requiresReacceptance: value
                }),
                'requiresReacceptance',
                'INVALID_DATA'
            );
        }
    });

    test('VCLD-D05 — Rejects reacceptance without acceptance', () => {

        expectValidationError(
            createValidData({
                requiresAcceptance: false,
                requiresReacceptance: true
            }),
            'requiresReacceptance',
            'INVALID_DATA'
        );
    });
});

// ========================================
// E — LEGAL CONTEXTS
// ========================================

describe('VCLD-E — Legal contexts', () => {

    test('VCLD-E01 — Accepts every configured legal context', () => {

        const contexts = Object.values(LEGAL_CONTEXTS);

        const result = validateCreateLegalDocument(
            createValidData({
                applicableContexts: contexts
            })
        );

        assert.deepEqual(
            result.applicableContexts,
            contexts
        );
    });

    test('VCLD-E02 — Rejects invalid context containers', () => {

        for (
            const applicableContexts of [
                null,
                {},
                'REGISTRATION',
                123
            ]
        ) {

            expectValidationError(
                createValidData({ applicableContexts }),
                'applicableContexts',
                'INVALID_LEGAL_CONTEXT'
            );
        }
    });

    test('VCLD-E03 — Rejects invalid context values', () => {

        for (
            const context of [
                'UNKNOWN_CONTEXT',
                null,
                123,
                {}
            ]
        ) {

            expectValidationError(
                createValidData({
                    applicableContexts: [context]
                }),
                'applicableContexts',
                'INVALID_LEGAL_CONTEXT'
            );
        }
    });

    test('VCLD-E04 — Rejects duplicated contexts', () => {

        expectValidationError(
            createValidData({
                applicableContexts: [
                    LEGAL_CONTEXTS.REGISTRATION,
                    LEGAL_CONTEXTS.REGISTRATION
                ]
            }),
            'applicableContexts',
            'INVALID_LEGAL_CONTEXT'
        );
    });

    test('VCLD-E05 — Rejects acceptance without context', () => {

        expectValidationError(
            createValidData({
                requiresAcceptance: true,
                applicableContexts: []
            }),
            'applicableContexts',
            'INVALID_LEGAL_CONTEXT'
        );
    });
});

// ========================================
// F — SECURITY AND RESTRICTED FIELDS
// ========================================

describe('VCLD-F — Security and restricted fields', () => {

    test('VCLD-F01 — Rejects restricted document properties', () => {

        const restrictedFields = [
            '_id',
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
                createValidData({
                    [field]: 'unauthorized'
                }),
                'unknownFields',
                'INVALID_DATA'
            );
        }
    });

    test('VCLD-F02 — Rejects unknown translation properties', () => {

        const data = createValidData();

        data.translations.es.admin = true;

        expectValidationError(
            data,
            'translations.es.unknownFields',
            'INVALID_DATA'
        );
    });

    test('VCLD-F03 — Rejects MongoDB operator properties', () => {

        expectValidationError(
            createValidData({
                $set: {
                    status: LEGAL_DOCUMENT_STATUS.PUBLISHED
                }
            }),
            'unknownFields',
            'INVALID_DATA'
        );
    });

    test('VCLD-F04 — Returns only authorized normalized fields', () => {

        const result = validateCreateLegalDocument(
            createValidData()
        );

        assert.deepEqual(
            Object.keys(result).sort(),

            [
                'type',
                'version',
                'status',
                'translations',
                'defaultLanguage',
                'requiresAcceptance',
                'requiresReacceptance',
                'applicableContexts'
            ].sort()
        );
    });

    test('VCLD-F05 — Does not mutate original input', () => {

        const data = createValidData();

        const original = structuredClone(data);

        const result = validateCreateLegalDocument(data);

        assert.deepEqual(data, original);

        assert.notEqual(
            result.translations,
            data.translations
        );

        assert.notEqual(
            result.translations.es,
            data.translations.es
        );

        assert.notEqual(
            result.applicableContexts,
            data.applicableContexts
        );
    });

    test('VCLD-F06 — Rejects prototype-related properties', () => {

        const data = createValidData();

        Object.defineProperty(data, '__proto__', {
            value: { polluted: true },
            enumerable: true
        });

        expectValidationError(
            data,
            'unknownFields',
            'INVALID_DATA'
        );

        assert.equal(Object.prototype.polluted, undefined);
    });
});

// ========================================
// G — ERROR STRUCTURE AND I18N
// ========================================

describe('VCLD-G — Error structure and i18n', () => {

    test('VCLD-G01 — Accumulates multiple field errors', () => {

        const data = createValidData({
            type: 'UNKNOWN',
            version: 'invalid',
            requiresAcceptance: 'true',
            defaultLanguage: '123'
        });

        assert.throws(
            () => validateCreateLegalDocument(data),

            error => {

                assert.equal(
                    error.code,
                    'INVALID_LEGAL_DOCUMENT_DATA'
                );

                assert.ok(error.details.type);

                assert.ok(error.details.version);

                assert.ok(error.details.requiresAcceptance);

                assert.ok(error.details.defaultLanguage);

                return true;
            }
        );
    });

    test('VCLD-G02 — Preserves structured field errors', () => {

        assert.throws(
            () => validateCreateLegalDocument(
                createValidData({ version: 'invalid' })
            ),

            error => {

                const fieldError = error.details.version;

                assert.equal(
                    fieldError.code,
                    'INVALID_LEGAL_DOCUMENT_VERSION'
                );

                assert.equal(
                    typeof fieldError.message,
                    'string'
                );

                assert.equal(
                    typeof fieldError.params,
                    'object'
                );

                return true;
            }
        );
    });

    test('VCLD-G03 — Includes translation parameters', () => {

        const data = createValidData();

        data.translations.es.title = 'a';

        assert.throws(
            () => validateCreateLegalDocument(data),

            error => {

                const fieldError =
                    error.details['translations.es.title'];

                assert.deepEqual(
                    fieldError.params,
                    {
                        min: 3,
                        max: 200
                    }
                );

                return true;
            }
        );
    });
});

// ========================================
// H — VALIDATOR AND MODEL CONTRACT
// ========================================

describe('VCLD-H — Validator and model compatibility', () => {

    test('VCLD-H01 — Model accepts validated document', async () => {

        const validatedData = validateCreateLegalDocument(
            createValidData()
        );

        const document = new LegalDocument(validatedData);

        await document.validate();

        assert.equal(
            document.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });

    test('VCLD-H02 — Model accepts normalized translations', async () => {

        const validatedData = validateCreateLegalDocument(
            createValidData({

                defaultLanguage: 'PT-BR',

                translations: {
                    'PT-BR': {
                        title: ' Termos legais ',
                        content: ' Conteúdo jurídico. '
                    }
                }
            })
        );

        const document = new LegalDocument(validatedData);

        await document.validate();

        assert.equal(
            document.defaultLanguage,
            'pt-br'
        );

        assert.equal(
            document.translations.get('pt-br').title,
            'Termos legais'
        );
    });

    test('VCLD-H03 — Model accepts default validator values', async () => {

        const validatedData = validateCreateLegalDocument({
            type: LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY,

            version: '1.0.0',

            translations: {
                es: {
                    title: 'Política de Privacidad',
                    content: 'Contenido informativo.'
                }
            }
        });

        const document = new LegalDocument(validatedData);

        await document.validate();

        assert.equal(document.requiresAcceptance, false);

        assert.equal(document.requiresReacceptance, false);

        assert.equal(document.defaultLanguage, 'es');

        assert.equal(document.applicableContexts.length, 0);
    });
});
