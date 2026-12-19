import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

// ========================================
// TEST HELPERS
// ========================================

const createBaseData = () => ({
    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
    version: '1.0.0',
    translations: {
        es: {
            title: 'Términos y Condiciones Generales',
            content: 'Documento legal de prueba.'
        },
        en: {
            title: 'General Terms and Conditions',
            content: 'Legal document for testing.'
        }
    },
    defaultLanguage: 'es',
    requiresAcceptance: true,
    requiresReacceptance: false,
    applicableContexts: [
        LEGAL_CONTEXTS.REGISTRATION
    ]
});

const createDocument = (overrides = {}) => {
    return new LegalDocument({
        ...createBaseData(),
        ...overrides
    });
};

const createPublishedDocument = (overrides = {}) => {
    return createDocument({
        status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
        publishedAt: new Date('2027-01-01T00:00:00.000Z'),
        effectiveAt: new Date('2027-02-01T00:00:00.000Z'),
        ...overrides
    });
};

const expectValid = async (document) => {
    await assert.doesNotReject(
        () => document.validate()
    );
};

const expectInvalid = async (document, field) => {
    await assert.rejects(
        () => document.validate(),
        (error) => {
            assert.equal(error.name, 'ValidationError');

            if (field) {
                assert.ok(
                    error.errors[field],
                    `Expected validation error in field: ${field}`
                );
            }

            return true;
        }
    );
};

// ========================================
// GROUP A — IDENTIFICATION AND VERSION
// ========================================

describe('LGD-A — Identification and version', () => {

    test('LGD-A01 — Accepts valid document', async () => {
        await expectValid(createDocument());
    });

    test('LGD-A02 — Rejects missing document type', async () => {
        await expectInvalid(
            createDocument({ type: undefined }),
            'type'
        );
    });

    test('LGD-A03 — Rejects unknown document type', async () => {
        await expectInvalid(
            createDocument({ type: 'UNKNOWN' }),
            'type'
        );
    });

    test('LGD-A04 — Accepts privacy policy type', async () => {
        await expectValid(
            createDocument({
                type: LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY
            })
        );
    });

    test('LGD-A05 — Rejects missing version', async () => {
        await expectInvalid(
            createDocument({ version: undefined }),
            'version'
        );
    });

    test('LGD-A06 — Rejects incomplete version', async () => {
        await expectInvalid(
            createDocument({ version: '1.0' }),
            'version'
        );
    });

    test('LGD-A07 — Rejects non-numeric version', async () => {
        await expectInvalid(
            createDocument({ version: 'version-one' }),
            'version'
        );
    });

    test('LGD-A08 — Accepts multi-digit version', async () => {
        await expectValid(
            createDocument({ version: '10.12.3' })
        );
    });

});

// ========================================
// GROUP B — DOCUMENT STATUS
// ========================================

describe('LGD-B — Document status', () => {

    test('LGD-B01 — Uses DRAFT as default status', () => {
        assert.equal(
            createDocument().status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });

    test('LGD-B02 — Rejects unknown status', async () => {
        await expectInvalid(
            createDocument({ status: 'UNKNOWN' }),
            'status'
        );
    });

    test('LGD-B03 — Rejects null status', async () => {
        await expectInvalid(
            createDocument({ status: null }),
            'status'
        );
    });

    test('LGD-B04 — Accepts published document', async () => {
        await expectValid(createPublishedDocument());
    });

    test('LGD-B05 — Accepts archived document', async () => {
        await expectValid(
            createPublishedDocument({
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED,
                archivedAt: new Date('2027-03-01T00:00:00.000Z')
            })
        );
    });

});

// ========================================
// GROUP C — TRANSLATIONS AND LANGUAGE
// ========================================

describe('LGD-C — Translations and language', () => {

    test('LGD-C01 — Stores translations as Map', () => {
        assert.ok(
            createDocument().translations instanceof Map
        );
    });

    test('LGD-C02 — Accepts Spanish and English', async () => {
        await expectValid(createDocument());
    });

    test('LGD-C03 — Rejects missing translations', async () => {
        await expectInvalid(
            createDocument({ translations: undefined }),
            'translations'
        );
    });

    test('LGD-C04 — Rejects empty translations', async () => {
        await expectInvalid(
            createDocument({ translations: {} }),
            'translations'
        );
    });

    test('LGD-C05 — Rejects null translation', async () => {
        await expectInvalid(
            createDocument({
                translations: {
                    ...createBaseData().translations,
                    pt: null
                }
            }),
            'translations'
        );
    });

    test('LGD-C06 — Rejects invalid language key', async () => {
        await expectInvalid(
            createDocument({
                translations: {
                    ...createBaseData().translations,
                    english: {
                        title: 'Valid title',
                        content: 'Valid content'
                    }
                }
            }),
            'translations'
        );
    });

    test('LGD-C07 — Rejects unavailable default language', async () => {
        await expectInvalid(
            createDocument({ defaultLanguage: 'fr' }),
            'defaultLanguage'
        );
    });

    test('LGD-C08 — Normalizes default language', async () => {
        const document = createDocument({
            defaultLanguage: ' EN '
        });

        assert.equal(document.defaultLanguage, 'en');
        await expectValid(document);
    });

    test('LGD-C09 — Rejects title shorter than minimum', async () => {
        await expectInvalid(
            createDocument({
                translations: {
                    es: {
                        title: 'A',
                        content: 'Valid content'
                    }
                }
            }),
            'translations.es.title'
        );
    });

    test('LGD-C10 — Rejects title longer than maximum', async () => {
        await expectInvalid(
            createDocument({
                translations: {
                    es: {
                        title: 'A'.repeat(201),
                        content: 'Valid content'
                    }
                }
            }),
            'translations.es.title'
        );
    });

    test('LGD-C11 — Rejects empty translation content', async () => {
        await expectInvalid(
            createDocument({
                translations: {
                    es: {
                        title: 'Valid title',
                        content: ''
                    }
                }
            }),
            'translations.es.content'
        );
    });

    test('LGD-C12 — Rejects whitespace-only content', async () => {
        await expectInvalid(
            createDocument({
                translations: {
                    es: {
                        title: 'Valid title',
                        content: '   '
                    }
                }
            }),
            'translations.es.content'
        );
    });

    test('LGD-C13 — Accepts additional language', async () => {
        await expectValid(
            createDocument({
                translations: {
                    ...createBaseData().translations,
                    pt: {
                        title: 'Termos e Condições Gerais',
                        content: 'Documento legal de teste.'
                    }
                }
            })
        );
    });

    test('LGD-C14 — Accepts regional language', async () => {
        await expectValid(
            createDocument({
                translations: {
                    ...createBaseData().translations,
                    'pt-br': {
                        title: 'Termos e Condições Gerais',
                        content: 'Documento legal de teste.'
                    }
                }
            })
        );
    });

    test('LGD-C15 — Uses Spanish as default language', () => {
        const document = createDocument({
            defaultLanguage: undefined
        });

        assert.equal(document.defaultLanguage, 'es');
    });

});

// ========================================
// GROUP D — ACCEPTANCE POLICIES
// ========================================

describe('LGD-D — Acceptance policies', () => {

    test('LGD-D01 — Accepts mandatory acceptance', async () => {
        await expectValid(
            createDocument({
                requiresAcceptance: true,
                requiresReacceptance: false
            })
        );
    });

    test('LGD-D02 — Accepts informational document', async () => {
        await expectValid(
            createDocument({
                requiresAcceptance: false,
                requiresReacceptance: false,
                applicableContexts: []
            })
        );
    });

    test('LGD-D03 — Accepts mandatory reacceptance', async () => {
        await expectValid(
            createDocument({
                requiresAcceptance: true,
                requiresReacceptance: true
            })
        );
    });

    test('LGD-D04 — Rejects reacceptance without acceptance', async () => {
        await expectInvalid(
            createDocument({
                requiresAcceptance: false,
                requiresReacceptance: true
            }),
            'requiresReacceptance'
        );
    });

    test('LGD-D05 — Rejects null acceptance policy', async () => {
        await expectInvalid(
            createDocument({ requiresAcceptance: null }),
            'requiresAcceptance'
        );
    });

    test('LGD-D06 — Rejects null reacceptance policy', async () => {
        await expectInvalid(
            createDocument({ requiresReacceptance: null }),
            'requiresReacceptance'
        );
    });

    test('LGD-D07 — Uses false as default acceptance policy', () => {
        const document = createDocument({
            requiresAcceptance: undefined
        });

        assert.equal(document.requiresAcceptance, false);
    });

    test('LGD-D08 — Uses false as default reacceptance policy', () => {
        const document = createDocument({
            requiresReacceptance: undefined
        });

        assert.equal(document.requiresReacceptance, false);
    });

});

// ========================================
// GROUP E — LEGAL CONTEXTS
// ========================================

describe('LGD-E — Legal contexts', () => {

    test('LGD-E01 — Accepts registration context', async () => {
        await expectValid(createDocument());
    });

    test('LGD-E02 — Accepts multiple legal contexts', async () => {
        await expectValid(
            createDocument({
                applicableContexts: [
                    LEGAL_CONTEXTS.REGISTRATION,
                    LEGAL_CONTEXTS.ACCOUNT_ACCESS,
                    LEGAL_CONTEXTS.COMMUNITY
                ]
            })
        );
    });

    test('LGD-E03 — Rejects unknown context', async () => {
        await expectInvalid(
            createDocument({
                applicableContexts: ['UNKNOWN']
            })
        );
    });

    test('LGD-E04 — Rejects duplicated contexts', async () => {
        await expectInvalid(
            createDocument({
                applicableContexts: [
                    LEGAL_CONTEXTS.REGISTRATION,
                    LEGAL_CONTEXTS.REGISTRATION
                ]
            }),
            'applicableContexts'
        );
    });

    test('LGD-E05 — Rejects mandatory acceptance without context', async () => {
        await expectInvalid(
            createDocument({
                requiresAcceptance: true,
                applicableContexts: []
            }),
            'applicableContexts'
        );
    });

    test('LGD-E06 — Allows informational document without context', async () => {
        await expectValid(
            createDocument({
                requiresAcceptance: false,
                applicableContexts: []
            })
        );
    });

    test('LGD-E07 — Rejects null context array', async () => {
        await expectInvalid(
            createDocument({
                applicableContexts: null
            }),
            'applicableContexts'
        );
    });

    test('LGD-E08 — Rejects null context value', async () => {
        await expectInvalid(
            createDocument({
                applicableContexts: [null]
            })
        );
    });

});

// ========================================
// GROUP F — DOCUMENT DATES
// ========================================

describe('LGD-F — Publication and effective dates', () => {

    test('LGD-F01 — Accepts draft without publication dates', async () => {
        await expectValid(createDocument());
    });

    test('LGD-F02 — Rejects publication date in draft', async () => {
        await expectInvalid(
            createDocument({
                publishedAt: new Date()
            }),
            'publishedAt'
        );
    });

    test('LGD-F03 — Rejects published document without publication date', async () => {
        await expectInvalid(
            createPublishedDocument({
                publishedAt: undefined
            }),
            'publishedAt'
        );
    });

    test('LGD-F04 — Rejects published document without effective date', async () => {
        await expectInvalid(
            createPublishedDocument({
                effectiveAt: undefined
            }),
            'effectiveAt'
        );
    });

    test('LGD-F05 — Accepts future effective date after publication', async () => {
        await expectValid(createPublishedDocument());
    });

    test('LGD-F06 — Accepts equal publication and effective dates', async () => {
        await expectValid(
            createPublishedDocument({
                effectiveAt: new Date('2027-01-01T00:00:00.000Z')
            })
        );
    });

    test('LGD-F07 — Rejects effective date before publication', async () => {
        await expectInvalid(
            createPublishedDocument({
                effectiveAt: new Date('2026-12-01T00:00:00.000Z')
            }),
            'effectiveAt'
        );
    });

    test('LGD-F08 — Rejects invalid publication date', async () => {
        await expectInvalid(
            createPublishedDocument({
                publishedAt: 'invalid-date'
            }),
            'publishedAt'
        );
    });

    test('LGD-F09 — Rejects invalid effective date', async () => {
        await expectInvalid(
            createPublishedDocument({
                effectiveAt: 'invalid-date'
            }),
            'effectiveAt'
        );
    });

    test('LGD-F10 — Rejects archived document without archive date', async () => {
        await expectInvalid(
            createPublishedDocument({
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED
            }),
            'archivedAt'
        );
    });

    test('LGD-F11 — Rejects archive date before publication', async () => {
        await expectInvalid(
            createPublishedDocument({
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED,
                archivedAt: new Date('2026-12-01T00:00:00.000Z')
            }),
            'archivedAt'
        );
    });

    test('LGD-F12 — Rejects archive date in published document', async () => {
        await expectInvalid(
            createPublishedDocument({
                archivedAt: new Date('2027-03-01T00:00:00.000Z')
            }),
            'archivedAt'
        );
    });

    test('LGD-F13 — Rejects archive date in draft', async () => {
        await expectInvalid(
            createDocument({
                archivedAt: new Date('2027-03-01T00:00:00.000Z')
            }),
            'archivedAt'
        );
    });

    test('LGD-F14 — Accepts valid archived document', async () => {
        await expectValid(
            createPublishedDocument({
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED,
                archivedAt: new Date('2027-03-01T00:00:00.000Z')
            })
        );
    });

});

// ========================================
// GROUP G — INDEXES
// ========================================

describe('LGD-G — Index declarations', () => {

    test('LGD-G01 — Declares three indexes', () => {
        assert.equal(
            LegalDocument.schema.indexes().length,
            3
        );
    });

    test('LGD-G02 — Declares unique type-version index', () => {
        const indexes = LegalDocument.schema.indexes();

        assert.ok(
            indexes.some(([fields, options]) =>
                fields.type === 1 &&
                fields.version === 1 &&
                Object.keys(fields).length === 2 &&
                options.unique === true
            )
        );
    });

    test('LGD-G03 — Declares document availability index', () => {
        const indexes = LegalDocument.schema.indexes();

        assert.ok(
            indexes.some(([fields]) =>
                fields.type === 1 &&
                fields.status === 1 &&
                fields.effectiveAt === -1 &&
                Object.keys(fields).length === 3
            )
        );
    });

    test('LGD-G04 — Declares legal context index', () => {
        const indexes = LegalDocument.schema.indexes();

        assert.ok(
            indexes.some(([fields]) =>
                fields.applicableContexts === 1 &&
                fields.status === 1 &&
                fields.effectiveAt === -1 &&
                Object.keys(fields).length === 3
            )
        );
    });

});

// ========================================
// GROUP H — SCHEMA CONFIGURATION
// ========================================

describe('LGD-H — Schema configuration', () => {

    test('LGD-H01 — Uses correct model name', () => {
        assert.equal(
            LegalDocument.modelName,
            'LegalDocument'
        );
    });

    test('LGD-H02 — Uses correct collection name', () => {
        assert.equal(
            LegalDocument.collection.name,
            'legal_documents'
        );
    });

    test('LGD-H03 — Enables timestamps', () => {
        assert.equal(
            LegalDocument.schema.options.timestamps,
            true
        );
    });

    test('LGD-H04 — Enables document revision and optimistic concurrency', () => {
        assert.equal(LegalDocument.schema.options.versionKey, 'revision');
        assert.equal(LegalDocument.schema.options.optimisticConcurrency, true);
    });

    test('LGD-H05 — Includes timestamp fields', () => {
        assert.ok(LegalDocument.schema.path('createdAt'));
        assert.ok(LegalDocument.schema.path('updatedAt'));
    });

    test('LGD-H06 — Translation subdocuments do not have ObjectId', () => {
        const document = createDocument();
        const translation = document.translations.get('es');

        assert.equal(translation._id, undefined);
    });

});