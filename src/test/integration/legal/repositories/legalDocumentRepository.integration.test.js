import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import LegalDocument from '../../../../models/legal/legalDocument.model.js';

import {
    legalDocumentRepository
} from '../../../../repositories/legal/legalDocument.repository.js';

import {
    LEGAL_DOCUMENT_TYPES
} from '../../../../constants/legal/legalDocumentTypes.constants.js';

import {
    LEGAL_DOCUMENT_STATUS
} from '../../../../constants/legal/legalDocumentStatus.constants.js';

import {
    LEGAL_CONTEXTS
} from '../../../../constants/legal/legalContexts.constants.js';

import {
    connectTestDatabase,
    assertTestDatabase,
    initializeTestIndexes,
    disconnectTestDatabase
} from '../../../helpers/testDatabase.js';

// ========================================
// TEST CONFIGURATION
// ========================================

const repository = legalDocumentRepository;

const TEST_VERSION_PREFIX =
    `${Date.now()}.${randomInt(100000, 999999)}`;

const DOCUMENT_TYPE =
    LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS;

const TEST_CONTEXT =
    LEGAL_CONTEXTS.REGISTRATION;

const createdDocumentIds = new Set();

let versionSequence = 0;

// ========================================
// TEST DATA FACTORY
// ========================================

const createDocumentData = (overrides = {}) => ({
    _id: new mongoose.Types.ObjectId(),

    type: DOCUMENT_TYPE,

    version: `${TEST_VERSION_PREFIX}.${versionSequence++}`,

    translations: {
        es: {
            title: 'Términos de prueba',
            content: 'Contenido legal para testing.'
        },

        en: {
            title: 'Test terms',
            content: 'Legal content for testing.'
        }
    },

    defaultLanguage: 'es',

    requiresAcceptance: true,
    requiresReacceptance: false,

    applicableContexts: [
        TEST_CONTEXT
    ],

    ...overrides
});

// ========================================
// PERSIST TEST DOCUMENT
// ========================================

const createTestDocument = async (
    overrides = {},
    options = {}
) => {
    assertTestDatabase();

    const data = createDocumentData(overrides);

    createdDocumentIds.add(
        data._id.toString()
    );

    return await repository.create(
        data,
        options
    );
};

// ========================================
// SAFE TEST FILTER
// ========================================

const getTestFilter = () => ({
    _id: {
        $in: [...createdDocumentIds]
    }
});

// ========================================
// SAFE CLEANUP
// ========================================

const cleanupTestDocuments = async () => {
    assertTestDatabase();

    if (createdDocumentIds.size === 0) {
        return;
    }

    await LegalDocument.deleteMany(
        getTestFilter()
    );
};

// ========================================
// INTEGRATION TEST SUITE
// ========================================

describe('LGDR — LegalDocument repository integration', {
    concurrency: false
}, () => {

    let primaryDocument;
    let secondaryDocument;
    let effectiveDocument;
    let futureDocument;

    // ========================================
    // SETUP
    // ========================================

    before(async () => {
        await connectTestDatabase();

        assertTestDatabase();

        await initializeTestIndexes([
            LegalDocument
        ]);
    });

    // ========================================
    // CLEANUP
    // ========================================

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
    // CREATE AND FIND
    // ========================================

    test('LGDR-01 — Creates legal document', async () => {
        primaryDocument = await createTestDocument();

        assert.ok(primaryDocument._id);

        assert.equal(
            primaryDocument.isNew,
            false
        );

        assert.equal(
            primaryDocument.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });

    test('LGDR-02 — Finds document by identifier', async () => {
        const document = await repository.findById(
            primaryDocument._id
        );

        assert.ok(document);

        assert.equal(
            document._id.toString(),
            primaryDocument._id.toString()
        );
    });

    test('LGDR-03 — Returns null for nonexistent document', async () => {
        const document = await repository.findById(
            new mongoose.Types.ObjectId()
        );

        assert.equal(document, null);
    });

    test('LGDR-04 — Finds document by type and version', async () => {
        const document = await repository.findByTypeAndVersion(
            DOCUMENT_TYPE,
            primaryDocument.version
        );

        assert.ok(document);

        assert.equal(
            document._id.toString(),
            primaryDocument._id.toString()
        );
    });

    test('LGDR-05 — Finds document history by type', async () => {
        secondaryDocument = await createTestDocument();

        const documents = await repository.findByType(
            DOCUMENT_TYPE
        );

        const documentIds = documents.map(
            document => document._id.toString()
        );

        assert.ok(
            documentIds.includes(
                primaryDocument._id.toString()
            )
        );

        assert.ok(
            documentIds.includes(
                secondaryDocument._id.toString()
            )
        );
    });

    // ========================================
    // FILTERS AND PAGINATION
    // ========================================

    test('LGDR-06 — Finds documents using filters', async () => {
        const documents = await repository.findAll({
            ...getTestFilter(),
            status: LEGAL_DOCUMENT_STATUS.DRAFT
        });

        assert.equal(documents.length, 2);

        assert.ok(
            documents.every(document =>
                document.status === LEGAL_DOCUMENT_STATUS.DRAFT
            )
        );
    });

    test('LGDR-07 — Supports deterministic pagination', async () => {
        const firstPage = await repository.findAll(
            getTestFilter(),
            {
                page: 1,
                limit: 1
            }
        );

        const secondPage = await repository.findAll(
            getTestFilter(),
            {
                page: 2,
                limit: 1
            }
        );

        const thirdPage = await repository.findAll(
            getTestFilter(),
            {
                page: 3,
                limit: 1
            }
        );

        assert.equal(firstPage.length, 1);
        assert.equal(secondPage.length, 1);
        assert.equal(thirdPage.length, 0);

        assert.notEqual(
            firstPage[0]._id.toString(),
            secondPage[0]._id.toString()
        );

        const allDocuments = await repository.findAll(
            getTestFilter()
        );

        assert.deepEqual(
            [
                firstPage[0]._id.toString(),
                secondPage[0]._id.toString()
            ],
            allDocuments.map(
                document => document._id.toString()
            )
        );
    });

    test('LGDR-08 — Counts filtered documents', async () => {
        const total = await repository.countDocuments(
            getTestFilter()
        );

        assert.equal(total, 2);
    });

    // ========================================
    // DRAFT UPDATE
    // ========================================

    test('LGDR-09 — Updates draft content', async () => {
        const updated = await repository.updateDraft(
            primaryDocument._id,
            {
                translations: {
                    es: {
                        title: 'Términos actualizados',
                        content: 'Nuevo contenido legal.'
                    },

                    en: {
                        title: 'Updated terms',
                        content: 'Updated legal content.'
                    }
                }
            }
        );

        assert.ok(updated);

        const stored = await repository.findById(
            primaryDocument._id
        );

        assert.equal(
            stored.translations.get('es').title,
            'Términos actualizados'
        );
    });

    test('LGDR-10 — Protects restricted properties', async () => {
        await repository.updateDraft(
            primaryDocument._id,
            {
                type: LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY,
                version: '999.999.999',
                status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
                publishedAt: new Date(),
                effectiveAt: new Date(),
                requiresReacceptance: true
            }
        );

        const document = await repository.findById(
            primaryDocument._id
        );

        assert.equal(
            document.type,
            DOCUMENT_TYPE
        );

        assert.equal(
            document.version,
            primaryDocument.version
        );

        assert.equal(
            document.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );

        assert.ok(document.publishedAt == null);
        assert.ok(document.effectiveAt == null);

        assert.equal(
            document.requiresReacceptance,
            true
        );
    });

    test('LGDR-11 — Rejects invalid draft updates', async () => {
        await assert.rejects(
            () => repository.updateDraft(
                primaryDocument._id,
                {
                    requiresAcceptance: false,
                    requiresReacceptance: true
                }
            ),
            {
                name: 'ValidationError'
            }
        );

        const document = await repository.findById(
            primaryDocument._id
        );

        assert.equal(
            document.requiresAcceptance,
            true
        );

        assert.equal(
            document.requiresReacceptance,
            true
        );
    });

    // ========================================
    // PUBLICATION
    // ========================================

    test('LGDR-12 — Publishes draft document', async () => {
        const now = new Date();

        const published = await repository.publish(
            primaryDocument._id,
            {
                publishedAt: now,
                effectiveAt: now
            }
        );

        assert.ok(published);

        assert.equal(
            published.status,
            LEGAL_DOCUMENT_STATUS.PUBLISHED
        );

        const stored = await repository.findById(
            primaryDocument._id
        );

        assert.equal(
            stored.status,
            LEGAL_DOCUMENT_STATUS.PUBLISHED
        );

        assert.equal(
            stored.effectiveAt.getTime(),
            now.getTime()
        );

        effectiveDocument = published;
    });

    test('LGDR-13 — Prevents published content modification', async () => {
        const result = await repository.updateDraft(
            effectiveDocument._id,
            {
                requiresAcceptance: false
            }
        );

        assert.equal(result, null);

        const document = await repository.findById(
            effectiveDocument._id
        );

        assert.equal(
            document.requiresAcceptance,
            true
        );
    });

    test('LGDR-14 — Prevents repeated publication', async () => {
        const now = new Date();

        const result = await repository.publish(
            effectiveDocument._id,
            {
                publishedAt: now,
                effectiveAt: now
            }
        );

        assert.equal(result, null);
    });

    test('LGDR-15 — Rejects invalid effective date', async () => {
        const now = new Date();

        await assert.rejects(
            () => repository.publish(
                secondaryDocument._id,
                {
                    publishedAt: now,
                    effectiveAt: new Date(
                        now.getTime() - 86400000
                    )
                }
            ),
            {
                name: 'ValidationError'
            }
        );

        const document = await repository.findById(
            secondaryDocument._id
        );

        assert.equal(
            document.status,
            LEGAL_DOCUMENT_STATUS.DRAFT
        );
    });

    // ========================================
    // EFFECTIVE DOCUMENT QUERIES
    // ========================================

    test('LGDR-16 — Finds effective candidates by type', async () => {
        const candidates =
            await repository.findEffectiveCandidatesByType(
                DOCUMENT_TYPE
            );

        assert.ok(
            candidates.some(document =>
                document._id.equals(effectiveDocument._id)
            )
        );

        assert.ok(
            candidates.every(document =>
                document.status === LEGAL_DOCUMENT_STATUS.PUBLISHED
            )
        );
    });

    test('LGDR-17 — Finds effective candidates by context', async () => {
        const candidates =
            await repository.findEffectiveCandidatesByContext(
                TEST_CONTEXT
            );

        assert.ok(
            candidates.some(document =>
                document._id.equals(effectiveDocument._id)
            )
        );

        assert.ok(
            candidates.every(document =>
                document.applicableContexts.includes(
                    TEST_CONTEXT
                )
            )
        );
    });

    test('LGDR-18 — Excludes future effective documents', async () => {
        const now = new Date();

        futureDocument = await createTestDocument({
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,

            publishedAt: now,

            effectiveAt: new Date(
                now.getTime() + 86400000
            )
        });

        const candidatesByType =
            await repository.findEffectiveCandidatesByType(
                DOCUMENT_TYPE,
                now
            );

        const candidatesByContext =
            await repository.findEffectiveCandidatesByContext(
                TEST_CONTEXT,
                now
            );

        assert.ok(
            !candidatesByType.some(document =>
                document._id.equals(futureDocument._id)
            )
        );

        assert.ok(
            !candidatesByContext.some(document =>
                document._id.equals(futureDocument._id)
            )
        );
    });

    // ========================================
    // ARCHIVE
    // ========================================

    test('LGDR-19 — Archives published documents', async () => {
        const archived = await repository.archive(
            effectiveDocument._id,
            new Date()
        );

        assert.ok(archived);

        assert.equal(
            archived.status,
            LEGAL_DOCUMENT_STATUS.ARCHIVED
        );

        const stored = await repository.findById(
            effectiveDocument._id
        );

        assert.equal(
            stored.status,
            LEGAL_DOCUMENT_STATUS.ARCHIVED
        );

        assert.ok(
            stored.archivedAt instanceof Date
        );

        const candidates =
            await repository.findEffectiveCandidatesByType(
                DOCUMENT_TYPE
            );

        assert.ok(
            !candidates.some(document =>
                document._id.equals(effectiveDocument._id)
            )
        );
    });

    test('LGDR-20 — Prevents archiving draft documents', async () => {
        const result = await repository.archive(
            secondaryDocument._id,
            new Date()
        );

        assert.equal(result, null);
    });

    test('LGDR-21 — Protects archived documents', async () => {
        const now = new Date();

        const updated = await repository.updateDraft(
            effectiveDocument._id,
            {
                requiresAcceptance: false
            }
        );

        const published = await repository.publish(
            effectiveDocument._id,
            {
                publishedAt: now,
                effectiveAt: now
            }
        );

        const archived = await repository.archive(
            effectiveDocument._id,
            now
        );

        assert.equal(updated, null);
        assert.equal(published, null);
        assert.equal(archived, null);

        const stored = await repository.findById(
            effectiveDocument._id
        );

        assert.equal(
            stored.status,
            LEGAL_DOCUMENT_STATUS.ARCHIVED
        );

        assert.equal(
            stored.requiresAcceptance,
            true
        );
    });

    // ========================================
    // TRANSACTION COMPATIBILITY
    // ========================================

    test('LGDR-22 — Propagates sessions and supports rollback', async () => {
        assertTestDatabase();

        const session = await mongoose.startSession();

        let transactionDocumentId;

        try {
            await assert.rejects(
                () => session.withTransaction(async () => {
                    const document = await createTestDocument(
                        {},
                        { session }
                    );

                    transactionDocumentId = document._id;

                    const found = await repository.findById(
                        transactionDocumentId,
                        { session }
                    );

                    assert.ok(found);

                    const outsideTransaction =
                        await repository.findById(
                            transactionDocumentId
                        );

                    assert.equal(
                        outsideTransaction,
                        null
                    );

                    const now = new Date();

                    const published = await repository.publish(
                        transactionDocumentId,
                        {
                            publishedAt: now,
                            effectiveAt: now
                        },
                        { session }
                    );

                    assert.equal(
                        published.status,
                        LEGAL_DOCUMENT_STATUS.PUBLISHED
                    );

                    throw new Error(
                        'FORCED_REPOSITORY_ROLLBACK'
                    );
                }),
                {
                    message: 'FORCED_REPOSITORY_ROLLBACK'
                }
            );

            const stored = await repository.findById(
                transactionDocumentId
            );

            assert.equal(stored, null);

        } finally {
            await session.endSession();
        }
    });

    // ========================================
    // CONCURRENT STATE PROTECTION
    // ========================================

    test('LGDR-23 — Prevents stale draft save after publication', async () => {
        const draft = await createTestDocument();

        const staleDocument = await LegalDocument.findById(
            draft._id
        );

        staleDocument.set(
            'translations.es.content',
            'Unauthorized stale modification.'
        );

        staleDocument.$where = {
            status: LEGAL_DOCUMENT_STATUS.DRAFT
        };

        const now = new Date();

        const published = await repository.publish(
            draft._id,
            {
                publishedAt: now,
                effectiveAt: now
            }
        );

        assert.ok(published);

        await assert.rejects(
            () => staleDocument.save(),
            {
                name: 'VersionError'
            }
        );

        const stored = await repository.findById(
            draft._id
        );

        assert.equal(
            stored.status,
            LEGAL_DOCUMENT_STATUS.PUBLISHED
        );

        assert.equal(
            stored.translations.get('es').content,
            'Contenido legal para testing.'
        );
    });

    // ========================================
    // SAFE CLEANUP
    // ========================================

    test('LGDR-24 — Removes generated test documents', async () => {
        await cleanupTestDocuments();

        const remaining = await repository.countDocuments(
            getTestFilter()
        );

        assert.equal(remaining, 0);
    });

});