import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';

import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

import {
    connectTestDatabase,
    assertTestDatabase,
    initializeTestIndexes,
    disconnectTestDatabase
} from '../../../helpers/testDatabase.js';

// ========================================
// TEST CONFIGURATION
// ========================================

const TEST_VERSION = `${Date.now()}.${randomInt(100000, 999999)}.0`;

const createdDocumentIds = new Set();

// ========================================
// TEST DATA FACTORY
// ========================================

const createBaseData = () => ({
    type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
    version: TEST_VERSION,

    translations: {
        es: {
            title: 'Términos y Condiciones de Prueba',
            content: 'Documento exclusivo para pruebas de integración.'
        },
        en: {
            title: 'Test Terms and Conditions',
            content: 'Document exclusively for integration testing.'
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
// PERSIST TEST DOCUMENT
// ========================================

const persistDocument = async (overrides = {}) => {
    assertTestDatabase();

    const document = new LegalDocument({
        ...createBaseData(),
        ...overrides
    });

    createdDocumentIds.add(document._id.toString());

    await document.save();

    return document;
};

// ========================================
// CLEANUP TEST DOCUMENTS
// ========================================

const cleanupTestDocuments = async () => {
    assertTestDatabase();

    if (createdDocumentIds.size === 0) {
        return;
    }

    await LegalDocument.deleteMany({
        _id: {
            $in: [...createdDocumentIds]
        }
    });
};

// ========================================
// INTEGRATION TEST SUITE
// ========================================

describe('LGDB-A — LegalDocument database integration', {
    concurrency: false
}, () => {
    let primaryDocument;

    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();

        await initializeTestIndexes([
            LegalDocument
        ]);
    });

    after(async () => {
        try {
            if (createdDocumentIds.size > 0) {
                await cleanupTestDocuments();
            }
        } finally {
            await disconnectTestDatabase();
        }
    });

    // ========================================
    // COLLECTION AND INDEXES
    // ========================================

    test('LGDB-A01 — Legal documents collection exists', async () => {
        const collections = await LegalDocument.db.db
            .listCollections({
                name: 'legal_documents'
            })
            .toArray();

        assert.equal(collections.length, 1);
    });

    test('LGDB-A02 — All declared indexes exist', async () => {
        const indexes = await LegalDocument.collection.indexes();

        const expectedIndexes = LegalDocument.schema.indexes();

        for (const [fields] of expectedIndexes) {
            const exists = indexes.some(index =>
                JSON.stringify(index.key) === JSON.stringify(fields)
            );

            assert.ok(
                exists,
                `Missing index: ${JSON.stringify(fields)}`
            );
        }
    });

    test('LGDB-A03 — Unique type-version index exists', async () => {
        const indexes = await LegalDocument.collection.indexes();

        const uniqueIndex = indexes.find(index =>
            index.key.type === 1 &&
            index.key.version === 1 &&
            Object.keys(index.key).length === 2
        );

        assert.ok(uniqueIndex);
        assert.equal(uniqueIndex.unique, true);
    });

    // ========================================
    // DOCUMENT PERSISTENCE
    // ========================================

    test('LGDB-A04 — Persists a valid legal document', async () => {
        primaryDocument = await persistDocument();

        assert.ok(primaryDocument._id);
        assert.equal(primaryDocument.isNew, false);
        assert.equal(
            primaryDocument.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });

    test('LGDB-A05 — Retrieves document by identifier', async () => {
        assert.ok(primaryDocument);

        const document = await LegalDocument.findById(
            primaryDocument._id
        );

        assert.ok(document);

        assert.equal(
            document._id.toString(),
            primaryDocument._id.toString()
        );

        assert.equal(document.version, TEST_VERSION);
    });

    // ========================================
    // UNIQUE CONSTRAINTS
    // ========================================

    test('LGDB-A06 — Rejects duplicated type and version', async () => {
        assert.ok(primaryDocument);

        await assert.rejects(
            () => persistDocument(),
            error => {
                assert.equal(error.code, 11000);
                return true;
            }
        );
    });

    test('LGDB-A07 — Allows different versions of same type', async () => {
        const document = await persistDocument({
            version: TEST_VERSION.replace(/\.0$/, '.1')
        });

        assert.ok(document._id);

        assert.equal(
            document.type,
            LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
        );

        assert.notEqual(document.version, TEST_VERSION);
    });

    test('LGDB-A08 — Allows same version for different types', async () => {
        const document = await persistDocument({
            type: LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY,
            requiresAcceptance: false
        });

        assert.ok(document._id);
        assert.equal(document.version, TEST_VERSION);

        assert.equal(
            document.type,
            LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY
        );
    });

    // ========================================
    // TRANSLATIONS
    // ========================================

    test('LGDB-A09 — Retrieves stored translations', async () => {
        assert.ok(primaryDocument);

        const document = await LegalDocument.findById(
            primaryDocument._id
        );

        assert.ok(document);
        assert.ok(document.translations instanceof Map);

        assert.equal(
            document.translations.get('es').title,
            'Términos y Condiciones de Prueba'
        );

        assert.equal(
            document.translations.get('en').title,
            'Test Terms and Conditions'
        );

        assert.equal(document.defaultLanguage, 'es');
    });

    // ========================================
    // LEGAL CONTEXTS
    // ========================================

    test('LGDB-A10 — Finds documents by legal context', async () => {
        assert.ok(primaryDocument);

        const documents = await LegalDocument.find({
            _id: primaryDocument._id,
            applicableContexts: LEGAL_CONTEXTS.REGISTRATION
        });

        assert.equal(documents.length, 1);
    });

    // ========================================
    // PUBLICATION AND AVAILABILITY
    // ========================================

    test('LGDB-A11 — Finds published and effective documents', async () => {
        const now = new Date();

        const document = await persistDocument({
            version: TEST_VERSION.replace(/\.0$/, '.2'),

            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,

            publishedAt: new Date(
                now.getTime() - 86400000
            ),

            effectiveAt: now
        });

        const result = await LegalDocument.findOne({
            _id: document._id,
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            effectiveAt: {
                $lte: now
            }
        });

        assert.ok(result);
    });

    test('LGDB-A12 — Excludes documents not yet effective', async () => {
        const now = new Date();

        const document = await persistDocument({
            version: TEST_VERSION.replace(/\.0$/, '.3'),

            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,

            publishedAt: now,

            effectiveAt: new Date(
                now.getTime() + 86400000
            )
        });

        const result = await LegalDocument.findOne({
            _id: document._id,
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            effectiveAt: {
                $lte: now
            }
        });

        assert.equal(result, null);
    });

    // ========================================
    // SAFE CLEANUP
    // ========================================

    test('LGDB-A13 — Removes generated test documents', async () => {
        await cleanupTestDocuments();

        const remainingDocuments =
            await LegalDocument.countDocuments({
                _id: {
                    $in: [...createdDocumentIds]
                }
            });

        assert.equal(remainingDocuments, 0);
    });
});