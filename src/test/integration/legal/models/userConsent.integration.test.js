import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';

import User from '../../../../models/user/user.model.js';
import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';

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

const TEST_RUN_ID = randomUUID();

const TEST_VERSION =
    `${Date.now()}.${randomInt(100000, 999999)}.0`;

const createdUserIds = new Set();
const createdDocumentIds = new Set();
const createdConsentIds = new Set();

// ========================================
// CREATE TEST USER
// ========================================

const createTestUser = async (suffix) => {
    assertTestDatabase();

    const user = new User({
        first_name: 'Test',
        last_name: 'Student',
        email: `${TEST_RUN_ID}-${suffix}@example.com`,
        birthDate: new Date('1990-01-01T00:00:00.000Z'),
        emailVerified: false
    });

    createdUserIds.add(user._id.toString());

    await user.save();

    return user;
};

// ========================================
// CREATE TEST LEGAL DOCUMENT
// ========================================

const createTestDocument = async (version) => {
    assertTestDatabase();

    const now = new Date();

    const document = new LegalDocument({
        type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
        version,
        status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
        translations: {
            es: {
                title: 'Términos y Condiciones de Prueba',
                content: 'Documento legal exclusivo para testing.'
            },
            en: {
                title: 'Test Terms and Conditions',
                content: 'Legal document exclusively for testing.'
            }
        },
        defaultLanguage: 'es',
        requiresAcceptance: true,
        requiresReacceptance: false,
        applicableContexts: [
            LEGAL_CONTEXTS.REGISTRATION
        ],
        publishedAt: now,
        effectiveAt: now
    });

    createdDocumentIds.add(document._id.toString());

    await document.save();

    return document;
};

// ========================================
// CREATE TEST CONSENT
// ========================================

const createTestConsent = async (userId, documentId, overrides = {}) => {
    assertTestDatabase();

    const consent = new UserConsent({
        user: userId,
        document: documentId,
        context: LEGAL_CONTEXTS.REGISTRATION,
        language: 'es',
        ...overrides
    });

    createdConsentIds.add(consent._id.toString());

    await consent.save();

    return consent;
};

// ========================================
// SAFE CLEANUP
// ========================================

const cleanupTestData = async () => {
    assertTestDatabase();

    if (createdConsentIds.size > 0) {
        await UserConsent.deleteMany({
            _id: {
                $in: [...createdConsentIds]
            }
        });
    }

    if (createdDocumentIds.size > 0) {
        await LegalDocument.deleteMany({
            _id: {
                $in: [...createdDocumentIds]
            }
        });
    }

    if (createdUserIds.size > 0) {
        await User.deleteMany({
            _id: {
                $in: [...createdUserIds]
            }
        });
    }
};

// ========================================
// INTEGRATION TEST SUITE
// ========================================

describe('LGDB-B — UserConsent database integration', {
    concurrency: false
}, () => {
    let primaryUser;
    let secondaryUser;

    let primaryDocument;
    let secondaryDocument;

    let primaryConsent;
    let secondaryConsent;

    // ========================================
    // SETUP
    // ========================================

    before(async () => {
        await connectTestDatabase();

        assertTestDatabase();

        await initializeTestIndexes([
            User,
            LegalDocument,
            UserConsent
        ]);

        primaryUser = await createTestUser('primary');
        secondaryUser = await createTestUser('secondary');

        primaryDocument = await createTestDocument(
            TEST_VERSION
        );

        secondaryDocument = await createTestDocument(
            TEST_VERSION.replace(/\.0$/, '.1')
        );
    });

    // ========================================
    // CLEANUP
    // ========================================

    after(async () => {
        try {
            if (
                createdConsentIds.size > 0 ||
                createdDocumentIds.size > 0 ||
                createdUserIds.size > 0
            ) {
                await cleanupTestData();
            }
        } finally {
            await disconnectTestDatabase();
        }
    });

    // ========================================
    // COLLECTION AND INDEXES
    // ========================================

    test('LGDB-B01 — User consents collection exists', async () => {
        const collections = await UserConsent.db.db
            .listCollections({
                name: 'user_consents'
            })
            .toArray();

        assert.equal(collections.length, 1);
    });

    test('LGDB-B02 — All declared indexes exist', async () => {
        const indexes = await UserConsent.collection.indexes();

        for (const [fields] of UserConsent.schema.indexes()) {
            const exists = indexes.some(index =>
                JSON.stringify(index.key) === JSON.stringify(fields)
            );

            assert.ok(
                exists,
                `Missing index: ${JSON.stringify(fields)}`
            );
        }
    });

    test('LGDB-B03 — Unique user-document index exists', async () => {
        const indexes = await UserConsent.collection.indexes();

        const uniqueIndex = indexes.find(index =>
            index.key.user === 1 &&
            index.key.document === 1 &&
            Object.keys(index.key).length === 2
        );

        assert.ok(uniqueIndex);
        assert.equal(uniqueIndex.unique, true);
    });

    // ========================================
    // CONSENT PERSISTENCE
    // ========================================

    test('LGDB-B04 — Persists valid consent', async () => {
        primaryConsent = await createTestConsent(
            primaryUser._id,
            primaryDocument._id
        );

        assert.ok(primaryConsent._id);
        assert.equal(primaryConsent.isNew, false);

        assert.ok(
            primaryConsent.acceptedAt instanceof Date
        );
    });

    test('LGDB-B05 — Retrieves consent by identifier', async () => {
        assert.ok(primaryConsent);

        const consent = await UserConsent.findById(
            primaryConsent._id
        );

        assert.ok(consent);

        assert.equal(
            consent.user.toString(),
            primaryUser._id.toString()
        );

        assert.equal(
            consent.document.toString(),
            primaryDocument._id.toString()
        );
    });

    // ========================================
    // UNIQUE CONSTRAINTS
    // ========================================

    test('LGDB-B06 — Rejects duplicated consent', async () => {
        assert.ok(primaryConsent);

        await assert.rejects(
            () => createTestConsent(
                primaryUser._id,
                primaryDocument._id
            ),
            error => {
                assert.equal(error.code, 11000);
                return true;
            }
        );
    });

    test('LGDB-B07 — Allows acceptance of different versions', async () => {
        secondaryConsent = await createTestConsent(
            primaryUser._id,
            secondaryDocument._id,
            {
                acceptedAt: new Date(
                    primaryConsent.acceptedAt.getTime() + 1
                )
            }
        );

        assert.ok(secondaryConsent._id);

        assert.notEqual(
            primaryConsent.document.toString(),
            secondaryConsent.document.toString()
        );
    });

    test('LGDB-B08 — Allows different users to accept same document', async () => {
        const consent = await createTestConsent(
            secondaryUser._id,
            primaryDocument._id
        );

        assert.ok(consent._id);

        assert.equal(
            consent.document.toString(),
            primaryDocument._id.toString()
        );

        assert.equal(
            consent.user.toString(),
            secondaryUser._id.toString()
        );
    });

    // ========================================
    // HISTORY AND QUERIES
    // ========================================

    test('LGDB-B09 — Retrieves user consent history', async () => {
        const history = await UserConsent.find({
            user: primaryUser._id
        }).sort({
            acceptedAt: -1
        });

        assert.equal(history.length, 2);

        assert.equal(
            history[0]._id.toString(),
            secondaryConsent._id.toString()
        );

        assert.equal(
            history[1]._id.toString(),
            primaryConsent._id.toString()
        );
    });

    test('LGDB-B10 — Finds consents by legal document', async () => {
        const consents = await UserConsent.find({
            document: primaryDocument._id
        });

        assert.equal(consents.length, 2);

        const userIds = consents.map(consent =>
            consent.user.toString()
        );

        assert.ok(
            userIds.includes(primaryUser._id.toString())
        );

        assert.ok(
            userIds.includes(secondaryUser._id.toString())
        );
    });

    // ========================================
    // MODEL REFERENCES
    // ========================================

    test('LGDB-B11 — Populates user and legal document', async () => {
        const consent = await UserConsent
            .findById(primaryConsent._id)
            .populate('user')
            .populate('document');

        assert.ok(consent);
        assert.ok(consent.user);
        assert.ok(consent.document);

        assert.equal(
            consent.user.email,
            primaryUser.email
        );

        assert.equal(
            consent.document.version,
            primaryDocument.version
        );

        assert.equal(
            consent.document.type,
            LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS
        );
    });

    // ========================================
    // LANGUAGE AND CONTEXT
    // ========================================

    test('LGDB-B12 — Preserves language and context', async () => {
        const consent = await UserConsent.findById(
            primaryConsent._id
        );

        assert.ok(consent);
        assert.equal(consent.language, 'es');

        assert.equal(
            consent.context,
            LEGAL_CONTEXTS.REGISTRATION
        );
    });

    // ========================================
    // IMMUTABLE FIELDS
    // ========================================

    test('LGDB-B13 — Protects immutable consent fields', async () => {
        const consent = await UserConsent.findById(
            primaryConsent._id
        );

        assert.ok(consent);

        consent.user = secondaryUser._id;
        consent.document = secondaryDocument._id;
        consent.language = 'en';
        consent.context = LEGAL_CONTEXTS.COMMUNITY;
        consent.acceptedAt = new Date('2000-01-01T00:00:00.000Z');

        await consent.save();

        const storedConsent = await UserConsent.findById(
            primaryConsent._id
        );

        assert.equal(
            storedConsent.user.toString(),
            primaryUser._id.toString()
        );

        assert.equal(
            storedConsent.document.toString(),
            primaryDocument._id.toString()
        );

        assert.equal(storedConsent.language, 'es');

        assert.equal(
            storedConsent.context,
            LEGAL_CONTEXTS.REGISTRATION
        );

        assert.equal(
            storedConsent.acceptedAt.getTime(),
            primaryConsent.acceptedAt.getTime()
        );
    });

    // ========================================
    // SAFE CLEANUP
    // ========================================

    test('LGDB-B14 — Removes generated test data', async () => {
        await cleanupTestData();

        const remainingConsents =
            await UserConsent.countDocuments({
                _id: {
                    $in: [...createdConsentIds]
                }
            });

        const remainingDocuments =
            await LegalDocument.countDocuments({
                _id: {
                    $in: [...createdDocumentIds]
                }
            });

        const remainingUsers =
            await User.countDocuments({
                _id: {
                    $in: [...createdUserIds]
                }
            });

        assert.equal(remainingConsents, 0);
        assert.equal(remainingDocuments, 0);
        assert.equal(remainingUsers, 0);
    });
});