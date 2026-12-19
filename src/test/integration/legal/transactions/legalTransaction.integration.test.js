import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import User from '../../../../models/user/user.model.js';
import AuthIdentity from '../../../../models/auth/authIdentity.model.js';
import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';

import { userRepository } from '../../../../repositories/user/user.repository.js';
import { authIdentityRepository } from '../../../../repositories/auth/authIdentity.repository.js';

import { AUTH_PROVIDERS } from '../../../../constants/auth/authProviders.constants.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

import { passwordHash } from '../../../../utils/security/passwordHash.js';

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
const createdIdentityIds = new Set();
const createdDocumentIds = new Set();
const createdConsentIds = new Set();

// ========================================
// CREATE USER DATA
// ========================================

const createUserData = (suffix, overrides = {}) => ({
    _id: new mongoose.Types.ObjectId(),
    first_name: 'Test',
    last_name: 'Student',
    email: `${TEST_RUN_ID}-${suffix}@example.com`,
    birthDate: new Date('1990-01-01T00:00:00.000Z'),
    emailVerified: false,
    ...overrides
});

// ========================================
// CREATE LEGAL DOCUMENT
// ========================================

const createTestDocument = async () => {
    assertTestDatabase();

    const now = new Date();

    const document = new LegalDocument({
        type: LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS,
        version: TEST_VERSION,
        status: LEGAL_DOCUMENT_STATUS.PUBLISHED,

        translations: {
            es: {
                title: 'Términos de prueba transaccional',
                content: 'Documento exclusivo para testing.'
            },
            en: {
                title: 'Transaction test terms',
                content: 'Document exclusively for testing.'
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
// TRANSACTION HELPER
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
// CREATE TRANSACTION USER
// ========================================

const createTransactionUser = async (data, session) => {
    assertTestDatabase();

    createdUserIds.add(data._id.toString());

    return await userRepository.create(
        data,
        { session }
    );
};

// ========================================
// CREATE LOCAL IDENTITY
// ========================================

const createLocalIdentity = async (
    userId,
    hashedPassword,
    session
) => {
    assertTestDatabase();

    const identityData = {
        _id: new mongoose.Types.ObjectId(),
        user: userId,
        provider: AUTH_PROVIDERS.LOCAL,
        passwordHash: hashedPassword
    };

    createdIdentityIds.add(
        identityData._id.toString()
    );

    return await authIdentityRepository.create(
        identityData,
        { session }
    );
};

// ========================================
// CREATE GOOGLE IDENTITY
// ========================================

const createGoogleIdentity = async (
    userId,
    providerUserId,
    session
) => {
    assertTestDatabase();

    const identityData = {
        _id: new mongoose.Types.ObjectId(),
        user: userId,
        provider: AUTH_PROVIDERS.GOOGLE,
        providerUserId
    };

    createdIdentityIds.add(
        identityData._id.toString()
    );

    return await authIdentityRepository.create(
        identityData,
        { session }
    );
};

// ========================================
// CREATE TRANSACTION CONSENT
// ========================================

const createTransactionConsent = async (
    userId,
    documentId,
    session,
    overrides = {}
) => {
    assertTestDatabase();

    const consent = new UserConsent({
        user: userId,
        document: documentId,
        context: LEGAL_CONTEXTS.REGISTRATION,
        language: 'es',
        ...overrides
    });

    createdConsentIds.add(
        consent._id.toString()
    );

    await consent.save({ session });

    return consent;
};

// ========================================
// ASSERT USER ROLLBACK
// ========================================

const expectUserRollback = async (userId) => {
    assertTestDatabase();

    const user = await User.findById(userId);

    const identities = await AuthIdentity.countDocuments({
        user: userId
    });

    const consents = await UserConsent.countDocuments({
        user: userId
    });

    assert.equal(user, null);
    assert.equal(identities, 0);
    assert.equal(consents, 0);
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

    if (createdIdentityIds.size > 0) {
        await AuthIdentity.deleteMany({
            _id: {
                $in: [...createdIdentityIds]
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

describe('LGDB-C — Legal transaction integration', {
    concurrency: false
}, () => {
    let legalDocument;
    let hashedPassword;

    let committedUser;
    let committedIdentity;
    let committedConsent;

    let committedGoogleUser;
    let committedGoogleIdentity;
    let committedGoogleConsent;

    const googleProviderUserId =
        `google-test-${TEST_RUN_ID}`;

    // ========================================
    // SETUP
    // ========================================

    before(async () => {
        await connectTestDatabase();

        assertTestDatabase();

        await initializeTestIndexes([
            User,
            AuthIdentity,
            LegalDocument,
            UserConsent
        ]);

        hashedPassword = await passwordHash(
            'TestPassword123'
        );

        legalDocument = await createTestDocument();
    });

    // ========================================
    // CLEANUP
    // ========================================

    after(async () => {
        try {
            if (
                createdUserIds.size > 0 ||
                createdIdentityIds.size > 0 ||
                createdDocumentIds.size > 0 ||
                createdConsentIds.size > 0
            ) {
                await cleanupTestData();
            }
        } finally {
            await disconnectTestDatabase();
        }
    });

    // ========================================
    // TRANSACTION SUPPORT
    // ========================================

    test('LGDB-C01 — Supports MongoDB transactions', async () => {
        await executeTransaction(async session => {
            assert.equal(
                session.inTransaction(),
                true
            );

            const document = await LegalDocument
                .findById(legalDocument._id)
                .session(session);

            assert.ok(document);
        });
    });

    // ========================================
    // SUCCESSFUL LOCAL REGISTRATION
    // ========================================

    test('LGDB-C02 — Commits complete local registration', async () => {
        const userData = createUserData(
            'local-success'
        );

        await executeTransaction(async session => {
            committedUser = await createTransactionUser(
                userData,
                session
            );

            committedIdentity = await createLocalIdentity(
                committedUser._id,
                hashedPassword,
                session
            );

            committedConsent = await createTransactionConsent(
                committedUser._id,
                legalDocument._id,
                session
            );

            assert.ok(committedUser._id);
            assert.ok(committedIdentity._id);
            assert.ok(committedConsent._id);
        });
    });

    // ========================================
    // VERIFY COMMITTED DATA
    // ========================================

    test('LGDB-C03 — Persists all entities after commit', async () => {
        assert.ok(committedUser);
        assert.ok(committedIdentity);
        assert.ok(committedConsent);

        const user = await User.findById(
            committedUser._id
        );

        const identity = await AuthIdentity
            .findById(committedIdentity._id);

        const consent = await UserConsent
            .findById(committedConsent._id);

        assert.ok(user);
        assert.ok(identity);
        assert.ok(consent);

        assert.equal(
            identity.provider,
            AUTH_PROVIDERS.LOCAL
        );

        assert.equal(
            identity.user.toString(),
            user._id.toString()
        );

        assert.equal(
            consent.user.toString(),
            user._id.toString()
        );

        assert.equal(
            consent.document.toString(),
            legalDocument._id.toString()
        );
    });

    // ========================================
    // FORCED ERROR ROLLBACK
    // ========================================

    test('LGDB-C04 — Rolls back registration after forced error', async () => {
        const userData = createUserData(
            'forced-rollback'
        );

        await assert.rejects(
            () => executeTransaction(async session => {
                const user = await createTransactionUser(
                    userData,
                    session
                );

                await createLocalIdentity(
                    user._id,
                    hashedPassword,
                    session
                );

                await createTransactionConsent(
                    user._id,
                    legalDocument._id,
                    session
                );

                throw new Error(
                    'FORCED_TRANSACTION_ROLLBACK'
                );
            }),
            {
                message: 'FORCED_TRANSACTION_ROLLBACK'
            }
        );

        await expectUserRollback(userData._id);
    });

    // ========================================
    // DUPLICATE CONSENT ROLLBACK
    // ========================================

    test('LGDB-C05 — Rolls back registration after duplicate consent', async () => {
        const userData = createUserData(
            'duplicate-consent'
        );

        await assert.rejects(
            () => executeTransaction(async session => {
                const user = await createTransactionUser(
                    userData,
                    session
                );

                await createLocalIdentity(
                    user._id,
                    hashedPassword,
                    session
                );

                await createTransactionConsent(
                    user._id,
                    legalDocument._id,
                    session
                );

                await createTransactionConsent(
                    user._id,
                    legalDocument._id,
                    session
                );
            }),
            error => {
                assert.equal(error.code, 11000);

                return true;
            }
        );

        await expectUserRollback(userData._id);
    });

    // ========================================
    // INVALID CONSENT ROLLBACK
    // ========================================

    test('LGDB-C06 — Rolls back registration after invalid consent', async () => {
        const userData = createUserData(
            'invalid-consent'
        );

        await assert.rejects(
            () => executeTransaction(async session => {
                const user = await createTransactionUser(
                    userData,
                    session
                );

                await createLocalIdentity(
                    user._id,
                    hashedPassword,
                    session
                );

                await createTransactionConsent(
                    user._id,
                    legalDocument._id,
                    session,
                    {
                        context: 'INVALID_CONTEXT'
                    }
                );
            }),
            error => {
                assert.equal(
                    error.name,
                    'ValidationError'
                );

                assert.ok(error.errors.context);

                return true;
            }
        );

        await expectUserRollback(userData._id);
    });

    // ========================================
    // EXISTING DATA PROTECTION
    // ========================================

    test('LGDB-C07 — Preserves previously committed entities', async () => {
        const user = await User.findById(
            committedUser._id
        );

        const identity = await AuthIdentity.findById(
            committedIdentity._id
        );

        const consent = await UserConsent.findById(
            committedConsent._id
        );

        const document = await LegalDocument.findById(
            legalDocument._id
        );

        assert.ok(user);
        assert.ok(identity);
        assert.ok(consent);
        assert.ok(document);

        assert.equal(
            user.email,
            committedUser.email
        );

        assert.equal(
            consent.user.toString(),
            user._id.toString()
        );

        assert.equal(
            consent.document.toString(),
            document._id.toString()
        );
    });

    // ========================================
    // SUCCESSFUL GOOGLE REGISTRATION
    // ========================================

    test('LGDB-C09 — Commits complete Google registration', async () => {
        const userData = createUserData(
            'google-success',
            {
                emailVerified: true
            }
        );

        await executeTransaction(async session => {
            committedGoogleUser =
                await createTransactionUser(
                    userData,
                    session
                );

            committedGoogleIdentity =
                await createGoogleIdentity(
                    committedGoogleUser._id,
                    googleProviderUserId,
                    session
                );

            committedGoogleConsent =
                await createTransactionConsent(
                    committedGoogleUser._id,
                    legalDocument._id,
                    session
                );
        });

        const user = await User.findById(
            committedGoogleUser._id
        );

        const identity = await AuthIdentity
            .findById(committedGoogleIdentity._id)
            .select('+providerUserId');

        const consent = await UserConsent.findById(
            committedGoogleConsent._id
        );

        assert.ok(user);
        assert.ok(identity);
        assert.ok(consent);

        assert.equal(user.emailVerified, true);

        assert.equal(
            identity.provider,
            AUTH_PROVIDERS.GOOGLE
        );

        assert.equal(
            identity.providerUserId,
            googleProviderUserId
        );

        assert.equal(
            identity.user.toString(),
            user._id.toString()
        );

        assert.equal(
            consent.user.toString(),
            user._id.toString()
        );

        assert.equal(
            consent.document.toString(),
            legalDocument._id.toString()
        );
    });

    // ========================================
    // DUPLICATE GOOGLE IDENTITY ROLLBACK
    // ========================================

    test('LGDB-C10 — Rolls back duplicated Google identity', async () => {
        const userData = createUserData(
            'google-duplicate',
            {
                emailVerified: true
            }
        );

        await assert.rejects(
            () => executeTransaction(async session => {
                const user = await createTransactionUser(
                    userData,
                    session
                );

                await createGoogleIdentity(
                    user._id,
                    googleProviderUserId,
                    session
                );

                await createTransactionConsent(
                    user._id,
                    legalDocument._id,
                    session
                );
            }),
            error => {
                assert.equal(error.code, 11000);

                return true;
            }
        );

        await expectUserRollback(userData._id);

        const originalIdentity =
            await AuthIdentity.findById(
                committedGoogleIdentity._id
            );

        assert.ok(originalIdentity);

        assert.equal(
            originalIdentity.user.toString(),
            committedGoogleUser._id.toString()
        );
    });

    // ========================================
    // SAFE CLEANUP VERIFICATION
    // ========================================

    test('LGDB-C08 — Removes generated transaction data', async () => {
        await cleanupTestData();

        const remainingUsers =
            await User.countDocuments({
                _id: {
                    $in: [...createdUserIds]
                }
            });

        const remainingIdentities =
            await AuthIdentity.countDocuments({
                _id: {
                    $in: [...createdIdentityIds]
                }
            });

        const remainingDocuments =
            await LegalDocument.countDocuments({
                _id: {
                    $in: [...createdDocumentIds]
                }
            });

        const remainingConsents =
            await UserConsent.countDocuments({
                _id: {
                    $in: [...createdConsentIds]
                }
            });

        assert.equal(remainingUsers, 0);
        assert.equal(remainingIdentities, 0);
        assert.equal(remainingDocuments, 0);
        assert.equal(remainingConsents, 0);
    });
});