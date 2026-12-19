import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import User from '../../../../models/user/user.model.js';
import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';

import {
    userConsentRepository
} from '../../../../repositories/legal/userConsent.repository.js';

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

const repository = userConsentRepository;

const TEST_RUN_ID = randomUUID();

const TEST_VERSION_PREFIX =
    `${Date.now()}.${randomInt(100000, 999999)}`;

const createdUserIds = new Set();
const createdDocumentIds = new Set();
const createdConsentIds = new Set();

let versionSequence = 0;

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

const createTestDocument = async () => {
    assertTestDatabase();

    const now = new Date();

    const document = new LegalDocument({
        type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,

        version:
            `${TEST_VERSION_PREFIX}.${versionSequence++}`,

        status: LEGAL_DOCUMENT_STATUS.PUBLISHED,

        translations: {
            es: {
                title: 'Documento legal de prueba',
                content: 'Contenido exclusivo para testing.'
            },

            en: {
                title: 'Test legal document',
                content: 'Content exclusively for testing.'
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

    createdDocumentIds.add(
        document._id.toString()
    );

    await document.save();

    return document;
};

// ========================================
// CREATE CONSENT DATA
// ========================================

const createConsentData = (
    userId,
    documentId,
    overrides = {}
) => {
    assertTestDatabase();

    const data = {
        _id: new mongoose.Types.ObjectId(),

        user: userId,
        document: documentId,

        context: LEGAL_CONTEXTS.REGISTRATION,

        language: 'es',

        ...overrides
    };

    createdConsentIds.add(
        data._id.toString()
    );

    return data;
};

// ========================================
// EXECUTE TRANSACTION
// ========================================

const executeTransaction = async (callback) => {
    assertTestDatabase();

    const session = await mongoose.startSession();

    try {
        return await session.withTransaction(
            () => callback(session)
        );
    } finally {
        await session.endSession();
    }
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

describe('LGCR — UserConsent repository integration', {
    concurrency: false
}, () => {

    let primaryUser;
    let secondaryUser;

    let documentA;
    let documentB;
    let documentC;
    let documentD;

    let primaryConsent;
    let batchConsents;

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

        documentA = await createTestDocument();
        documentB = await createTestDocument();
        documentC = await createTestDocument();
        documentD = await createTestDocument();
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
    // CREATE AND FIND
    // ========================================

    test('LGCR-01 — Creates individual consent', async () => {
        primaryConsent = await repository.create(
            createConsentData(
                primaryUser._id,
                documentA._id
            )
        );

        assert.ok(primaryConsent._id);

        assert.equal(
            primaryConsent.isNew,
            false
        );

        assert.ok(
            primaryConsent.acceptedAt instanceof Date
        );
    });

    test('LGCR-02 — Finds consent by identifier', async () => {
        const consent = await repository.findById(
            primaryConsent._id
        );

        assert.ok(consent);

        assert.equal(
            consent._id.toString(),
            primaryConsent._id.toString()
        );
    });

    test('LGCR-03 — Returns null for nonexistent consent', async () => {
        const consent = await repository.findById(
            new mongoose.Types.ObjectId()
        );

        assert.equal(consent, null);
    });

    test('LGCR-04 — Finds consent by user and document', async () => {
        const consent =
            await repository.findByUserAndDocument(
                primaryUser._id,
                documentA._id
            );

        assert.ok(consent);

        assert.equal(
            consent._id.toString(),
            primaryConsent._id.toString()
        );
    });

    // ========================================
    // MULTIPLE INSERTIONS
    // ========================================

    test('LGCR-05 — Creates multiple consents', async () => {
        batchConsents = await repository.createMany([
            createConsentData(
                primaryUser._id,
                documentB._id,
                {
                    acceptedAt: new Date(
                        primaryConsent.acceptedAt.getTime() + 1
                    )
                }
            ),

            createConsentData(
                primaryUser._id,
                documentC._id,
                {
                    acceptedAt: new Date(
                        primaryConsent.acceptedAt.getTime() + 2
                    )
                }
            ),

            createConsentData(
                secondaryUser._id,
                documentA._id
            )
        ]);

        assert.equal(batchConsents.length, 3);

        for (const consent of batchConsents) {
            const stored = await repository.findById(
                consent._id
            );

            assert.ok(stored);
        }
    });

    test('LGCR-06 — Accepts empty consent array', async () => {
        const result = await repository.createMany([]);

        assert.deepEqual(result, []);
    });

    // ========================================
    // USER HISTORY
    // ========================================

    test('LGCR-07 — Retrieves user consent history', async () => {
        const history = await repository.findByUser(
            primaryUser._id
        );

        assert.equal(history.length, 3);

        assert.ok(
            history.every(consent =>
                consent.user.equals(primaryUser._id)
            )
        );

        assert.deepEqual(
            history.map(consent =>
                consent._id.toString()
            ),

            [
                batchConsents[1]._id.toString(),
                batchConsents[0]._id.toString(),
                primaryConsent._id.toString()
            ]
        );
    });

    test('LGCR-08 — Paginates user consent history', async () => {
        const firstPage = await repository.findByUser(
            primaryUser._id,
            {
                page: 1,
                limit: 2
            }
        );

        const secondPage = await repository.findByUser(
            primaryUser._id,
            {
                page: 2,
                limit: 2
            }
        );

        const thirdPage = await repository.findByUser(
            primaryUser._id,
            {
                page: 3,
                limit: 2
            }
        );

        assert.equal(firstPage.length, 2);
        assert.equal(secondPage.length, 1);
        assert.equal(thirdPage.length, 0);

        const ids = [
            ...firstPage,
            ...secondPage
        ].map(consent => consent._id.toString());

        assert.equal(
            new Set(ids).size,
            3
        );
    });

    // ========================================
    // DOCUMENT CONSENTS
    // ========================================

    test('LGCR-09 — Finds consents by legal document', async () => {
        const consents = await repository.findByDocument(
            documentA._id
        );

        assert.equal(consents.length, 2);

        assert.ok(
            consents.every(consent =>
                consent.document.equals(documentA._id)
            )
        );
    });

    test('LGCR-10 — Paginates document consents', async () => {
        const firstPage = await repository.findByDocument(
            documentA._id,
            {
                page: 1,
                limit: 1
            }
        );

        const secondPage = await repository.findByDocument(
            documentA._id,
            {
                page: 2,
                limit: 1
            }
        );

        const thirdPage = await repository.findByDocument(
            documentA._id,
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
    });

    // ========================================
    // MULTIPLE DOCUMENT QUERIES
    // ========================================

    test('LGCR-11 — Finds consents for multiple documents', async () => {
        const consents =
            await repository.findByUserAndDocuments(
                primaryUser._id,
                [
                    documentA._id,
                    documentB._id,
                    documentD._id
                ]
            );

        assert.equal(consents.length, 2);

        const documentIds = consents.map(
            consent => consent.document.toString()
        );

        assert.ok(
            documentIds.includes(
                documentA._id.toString()
            )
        );

        assert.ok(
            documentIds.includes(
                documentB._id.toString()
            )
        );

        assert.ok(
            !documentIds.includes(
                documentD._id.toString()
            )
        );

        assert.ok(
            consents.every(consent =>
                consent.user.equals(primaryUser._id)
            )
        );
    });

    test('LGCR-12 — Accepts empty document identifier array', async () => {
        const result =
            await repository.findByUserAndDocuments(
                primaryUser._id,
                []
            );

        assert.deepEqual(result, []);
    });

    // ========================================
    // EXISTENCE QUERIES
    // ========================================

    test('LGCR-13 — Detects existing consent', async () => {
        const exists =
            await repository.existsByUserAndDocument(
                primaryUser._id,
                documentA._id
            );

        assert.equal(exists, true);
    });

    test('LGCR-14 — Detects missing consent', async () => {
        const exists =
            await repository.existsByUserAndDocument(
                primaryUser._id,
                documentD._id
            );

        assert.equal(exists, false);
    });

    // ========================================
    // COUNT QUERIES
    // ========================================

    test('LGCR-15 — Counts consents by user', async () => {
        const count = await repository.countByUser(
            primaryUser._id
        );

        assert.equal(count, 3);
    });

    test('LGCR-16 — Counts consents by document', async () => {
        const count = await repository.countByDocument(
            documentA._id
        );

        assert.equal(count, 2);
    });

    // ========================================
    // UNIQUE CONSTRAINT
    // ========================================

    test('LGCR-17 — Rejects duplicated consent', async () => {
        await assert.rejects(
            () => repository.create(
                createConsentData(
                    primaryUser._id,
                    documentA._id
                )
            ),
            error => {
                assert.equal(error.code, 11000);

                return true;
            }
        );

        const count = await repository.countByUser(
            primaryUser._id
        );

        assert.equal(count, 3);
    });

    // ========================================
    // TRANSACTION ISOLATION AND ROLLBACK
    // ========================================

    test('LGCR-18 — Propagates sessions and supports rollback', async () => {
        const consentData = createConsentData(
            primaryUser._id,
            documentD._id
        );

        await assert.rejects(
            () => executeTransaction(async session => {

                await repository.create(
                    consentData,
                    { session }
                );

                const inside =
                    await repository.findById(
                        consentData._id,
                        { session }
                    );

                assert.ok(inside);

                const outside =
                    await repository.findById(
                        consentData._id
                    );

                assert.equal(outside, null);

                const exists =
                    await repository.existsByUserAndDocument(
                        primaryUser._id,
                        documentD._id,
                        { session }
                    );

                assert.equal(exists, true);

                const count =
                    await repository.countByUser(
                        primaryUser._id,
                        { session }
                    );

                assert.equal(count, 4);

                throw new Error(
                    'FORCED_CONSENT_ROLLBACK'
                );
            }),

            {
                message: 'FORCED_CONSENT_ROLLBACK'
            }
        );

        const stored = await repository.findById(
            consentData._id
        );

        assert.equal(stored, null);

        assert.equal(
            await repository.countByUser(primaryUser._id),
            3
        );
    });

    // ========================================
    // BATCH INSERTION ROLLBACK
    // ========================================

    test('LGCR-19 — Rolls back batch insertion after duplicate consent', async () => {
        const validConsent = createConsentData(
            primaryUser._id,
            documentD._id
        );

        const duplicateConsent = createConsentData(
            primaryUser._id,
            documentA._id
        );

        await assert.rejects(
            () => executeTransaction(async session => {

                await repository.createMany(
                    [
                        validConsent,
                        duplicateConsent
                    ],
                    { session }
                );

            }),

            error => {
                assert.equal(error.code, 11000);

                return true;
            }
        );

        const stored = await repository.findById(
            validConsent._id
        );

        assert.equal(stored, null);

        const originalConsent =
            await repository.findByUserAndDocument(
                primaryUser._id,
                documentA._id
            );

        assert.ok(originalConsent);

        assert.equal(
            originalConsent._id.toString(),
            primaryConsent._id.toString()
        );

        assert.equal(
            await repository.countByUser(primaryUser._id),
            3
        );
    });

    // ========================================
    // SAFE CLEANUP VERIFICATION
    // ========================================

    test('LGCR-20 — Removes generated test data', async () => {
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