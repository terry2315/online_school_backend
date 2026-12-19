import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import User from '../../../../models/user/user.model.js';
import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';

import { userRepository } from '../../../../repositories/user/user.repository.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { userConsentRepository } from '../../../../repositories/legal/userConsent.repository.js';

import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

import { registerLegalAcceptancesService } from '../../../../services/legal/consents/registerLegalAcceptances.service.js';
import { selectLatestEffectiveDocuments } from '../../../../services/legal/common/legalDocumentEffectiveness.utils.js';

import {
    connectTestDatabase,
    assertTestDatabase,
    initializeTestIndexes,
    disconnectTestDatabase
} from '../../../helpers/testDatabase.js';

// Test configuration
const TYPES = LEGAL_DOCUMENT_TYPES;
const STATUS = LEGAL_DOCUMENT_STATUS;
const CONTEXTS = LEGAL_CONTEXTS;

const TEST_RUN_ID = randomUUID();
const VERSION_PREFIX = `${Date.now()}.${randomInt(100000, 999999)}`;

const REFERENCE_DATE = new Date('1999-12-15T12:00:00.000Z');
const PUBLICATION_DATE = new Date('1999-01-01T12:00:00.000Z');
const HISTORICAL_ACCEPTANCE_DATE = new Date('1999-02-01T12:00:00.000Z');
const REPLACEMENT_DATE = new Date('1999-03-01T12:00:00.000Z');

let documentSequence = 0;

const TRANSACTION_OPTIONS = Object.freeze({
    readPreference: 'primary',
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' }
});

// Create isolated testing transaction
const withTestTransaction = async (callback) => {
    assertTestDatabase();

    const session = await mongoose.startSession();

    try {
        session.startTransaction(TRANSACTION_OPTIONS);
        return await callback(session);
    } finally {
        try {
            if (session.inTransaction()) {
                await session.abortTransaction();
            }
        } finally {
            await session.endSession();
        }
    }
};

// Create test user
const createUser = async (session, overrides = {}) => {
    assertTestDatabase();

    return userRepository.create({
        first_name: 'Test',
        last_name: 'Student',
        email: `${TEST_RUN_ID}-${randomUUID()}@example.com`,
        birthDate: new Date('1970-01-01T00:00:00.000Z'),
        emailVerified: true,
        isActive: true,
        ...overrides
    }, { session });
};

// Create published legal document
const createPublished = async (session, overrides = {}) => {
    assertTestDatabase();

    const [document] = await LegalDocument.create([{
        type: TYPES.TERMS_AND_CONDITIONS,
        version: `${VERSION_PREFIX}.${++documentSequence}`,
        status: STATUS.PUBLISHED,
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
        applicableContexts: [CONTEXTS.REGISTRATION],
        publishedAt: new Date(PUBLICATION_DATE),
        effectiveAt: new Date(PUBLICATION_DATE),
        ...overrides
    }], { session });

    return document;
};

// Create historical consent
const createHistoricalConsent = async (
    userId,
    documentId,
    session,
    overrides = {}
) => {
    assertTestDatabase();

    const [consent] = await UserConsent.create([{
        user: userId,
        document: documentId,
        acceptedAt: new Date(HISTORICAL_ACCEPTANCE_DATE),
        context: CONTEXTS.REGISTRATION,
        language: 'es',
        ...overrides
    }], { session });

    return consent;
};

// Build acceptance payload
const createAcceptance = (document, overrides = {}) => ({
    documentId: document._id.toString(),
    accepted: true,
    language: 'es',
    ...overrides
});

// Execute registration service
const register = (
    userId,
    acceptances,
    session,
    context = CONTEXTS.REGISTRATION
) => registerLegalAcceptancesService(
    userId,
    context,
    acceptances,
    {
        referenceDate: new Date(REFERENCE_DATE),
        session
    }
);

// Assert operational error
const expectOperationalError = (
    action,
    code,
    statusCode,
    verifyDetails = () => { }
) => assert.rejects(action, error => {
    assert.equal(error.name, 'AppError');
    assert.equal(error.code, code);
    assert.equal(error.statusCode, statusCode);
    assert.equal(error.isOperational, true);

    verifyDetails(error.details);

    return true;
});

// Assert persisted consent
const assertConsent = (consent, user, document, language = 'es') => {
    assert.ok(consent._id);
    assert.equal(consent.user.toString(), user._id.toString());
    assert.equal(consent.document.toString(), document._id.toString());
    assert.equal(consent.context, CONTEXTS.REGISTRATION);
    assert.equal(consent.language, language);
    assert.equal(consent.acceptedAt.getTime(), REFERENCE_DATE.getTime());
};

// Manage committed testing fixtures
const withCommittedFixtures = async (callback) => {
    assertTestDatabase();

    const userIds = [];
    const documentIds = [];

    const fixtures = {
        createUser: async (session, overrides = {}) => {
            const _id = new mongoose.Types.ObjectId();
            userIds.push(_id);

            return createUser(session, {
                ...overrides,
                _id
            });
        },

        createDocument: async (session, overrides = {}) => {
            const _id = new mongoose.Types.ObjectId();
            documentIds.push(_id);

            return createPublished(session, {
                ...overrides,
                _id
            });
        }
    };

    try {
        return await callback(fixtures);
    } finally {
        assertTestDatabase();

        if (userIds.length > 0) {
            await UserConsent.deleteMany({
                user: { $in: userIds }
            });
        }

        if (documentIds.length > 0) {
            await LegalDocument.deleteMany({
                _id: { $in: documentIds }
            });
        }

        if (userIds.length > 0) {
            await User.deleteMany({
                _id: { $in: userIds }
            });
        }

        // Verify cleanup
        if (userIds.length > 0) {
            assert.equal(
                await UserConsent.countDocuments({
                    user: { $in: userIds }
                }),
                0
            );

            assert.equal(
                await User.countDocuments({
                    _id: { $in: userIds }
                }),
                0
            );
        }

        if (documentIds.length > 0) {
            assert.equal(
                await LegalDocument.countDocuments({
                    _id: { $in: documentIds }
                }),
                0
            );
        }
    }
};

// Register legal acceptances integration
describe('RLA — Register legal acceptances integration', {
    concurrency: false
}, () => {

    // Setup
    before(async () => {
        await connectTestDatabase();

        assertTestDatabase();

        await initializeTestIndexes([
            User,
            LegalDocument,
            UserConsent
        ]);

        // Prevent interference from existing historical documents
        const candidates = await legalDocumentRepository.findEffectivenessCandidates();

        const existingDocuments = selectLatestEffectiveDocuments(
            candidates, REFERENCE_DATE
        );

        assert.equal(
            existingDocuments.length,
            0,
            'Existen documentos históricos que interfieren con la fecha de testing.'
        );
    });

    // Cleanup
    after(async () => {
        if (mongoose.connection.readyState === 1) {
            await disconnectTestDatabase();
        }
    });

    // Input validation
    test('RLA-01 — Rejects invalid user identifiers', async () => {
        await expectOperationalError(
            () => register('invalid-id', [], undefined),
            'INVALID_ID',
            400
        );
    });

    test('RLA-02 — Rejects invalid legal contexts', async () => {
        const userId = new mongoose.Types.ObjectId();

        await expectOperationalError(
            () => register(userId, [], undefined, 'INVALID_CONTEXT'),
            'INVALID_LEGAL_CONTEXT',
            400
        );
    });

    test('RLA-03 — Rejects invalid acceptance payloads', async () => {
        const userId = new mongoose.Types.ObjectId();
        const documentId = new mongoose.Types.ObjectId().toString();

        const invalidPayloads = [
            null,
            {},
            [{
                documentId,
                accepted: false,
                language: 'es'
            }],
            [
                { documentId, accepted: true, language: 'es' },
                { documentId, accepted: true, language: 'es' }
            ]
        ];

        for (const payload of invalidPayloads) {
            await expectOperationalError(
                () => register(userId, payload, undefined),
                'INVALID_LEGAL_ACCEPTANCE_DATA',
                400
            );
        }
    });

    test('RLA-04 — Rejects invalid and future reference dates', async () => {
        const userId = new mongoose.Types.ObjectId();

        const invalidDates = [
            null,
            '1999-12-15',
            new Date(NaN),
            new Date(Date.now() + 60000)
        ];

        for (const referenceDate of invalidDates) {
            await assert.rejects(
                () => registerLegalAcceptancesService(
                    userId,
                    CONTEXTS.REGISTRATION,
                    [],
                    { referenceDate }
                ),
                TypeError
            );
        }
    });

    // Transaction validation
    test('RLA-05 — Rejects external sessions without active transactions', async () => {
        const session = await mongoose.startSession();

        try {
            await assert.rejects(
                () => register(
                    new mongoose.Types.ObjectId(),
                    [],
                    session
                ),
                {
                    message: 'La sesión externa debe tener una transacción activa.'
                }
            );
        } finally {
            await session.endSession();
        }
    });

    // User validation
    test('RLA-06 — Rejects nonexistent users', async () => {
        await withTestTransaction(async session => {
            await expectOperationalError(
                () => register(new mongoose.Types.ObjectId(), [], session),
                'USER_NOT_FOUND',
                404
            );
        });
    });

    test('RLA-07 — Rejects disabled users', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session, { isActive: false });

            await expectOperationalError(
                () => register(user._id, [], session),
                'ACCOUNT_DISABLED',
                403
            );
        });
    });

    // Document availability
    test('RLA-08 — Rejects unavailable mandatory documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            await expectOperationalError(
                () => register(user._id, [], session),
                'LEGAL_DOCUMENT_NOT_AVAILABLE',
                503
            );
        });
    });

    test('RLA-09 — Rejects missing mandatory acceptances', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createPublished(session);

            await expectOperationalError(
                () => register(user._id, [], session),
                'LEGAL_ACCEPTANCE_REQUIRED',
                400,
                details => {
                    assert.ok(
                        details.missingDocumentIds.includes(document._id.toString())
                    );
                }
            );
        });
    });

    test('RLA-10 — Rejects nonexistent legal documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            await createPublished(session);

            const documentId = new mongoose.Types.ObjectId().toString();

            await expectOperationalError(
                () => register(user._id, [{
                    documentId,
                    accepted: true,
                    language: 'es'
                }], session),
                'LEGAL_DOCUMENT_NOT_FOUND',
                404
            );
        });
    });

    test('RLA-11 — Rejects outdated legal document versions', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const previous = await createPublished(session);

            const current = await createPublished(session, {
                effectiveAt: new Date(REPLACEMENT_DATE)
            });

            await expectOperationalError(
                () => register(user._id, [
                    createAcceptance(previous)
                ], session),
                'LEGAL_DOCUMENT_VERSION_OUTDATED',
                409,
                details => {
                    assert.equal(
                        details.currentDocumentId,
                        current._id.toString()
                    );
                }
            );
        });
    });

    test('RLA-12 — Rejects unavailable document languages', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createPublished(session);

            await expectOperationalError(
                () => register(user._id, [
                    createAcceptance(document, { language: 'fr' })
                ], session),
                'INVALID_LEGAL_DOCUMENT_LANGUAGE',
                400
            );
        });
    });

    test('RLA-13 — Rejects acceptance of informational documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY,
                requiresAcceptance: false
            });

            await expectOperationalError(
                () => register(user._id, [
                    createAcceptance(privacy)
                ], session),
                'INVALID_LEGAL_ACCEPTANCE_DATA',
                400
            );
        });
    });

    // Consent registration
    test('RLA-14 — Persists consent within an external transaction', async () => {
        let userId;
        let documentId;
        let consentId;

        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createPublished(session);

            const consents = await register(user._id, [
                createAcceptance(document)
            ], session);

            assert.equal(consents.length, 1);
            assertConsent(consents[0], user, document);

            userId = user._id;
            documentId = document._id;
            consentId = consents[0]._id;

            const persisted = await UserConsent.findById(consentId).session(session);
            assert.ok(persisted);

            assert.equal(await UserConsent.findById(consentId), null);
            assert.equal(session.inTransaction(), true);
        });

        assert.equal(await User.findById(userId), null);
        assert.equal(await LegalDocument.findById(documentId), null);
        assert.equal(await UserConsent.findById(consentId), null);
    });

    test('RLA-15 — Registers multiple mandatory acceptances', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY
            });

            const consents = await register(user._id, [
                createAcceptance(terms),
                createAcceptance(privacy, { language: 'en' })
            ], session);

            assert.equal(consents.length, 2);
            assertConsent(consents[0], user, terms);
            assertConsent(consents[1], user, privacy, 'en');

            assert.equal(
                await UserConsent.countDocuments({ user: user._id }).session(session),
                2
            );
        });
    });

    // Historical acceptance policy
    test('RLA-16 — Registers only pending legal obligations', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const terms = await createPublished(session);

            const privacy = await createPublished(session, {
                type: TYPES.PRIVACY_POLICY
            });

            await createHistoricalConsent(user._id, terms._id, session);

            const consents = await register(user._id, [
                createAcceptance(privacy)
            ], session);

            assert.equal(consents.length, 1);
            assertConsent(consents[0], user, privacy);

            assert.equal(
                await UserConsent.countDocuments({ user: user._id }).session(session),
                2
            );
        });
    });

    test('RLA-17 — Preserves valid historical acceptances', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const previous = await createPublished(session);

            await createPublished(session, {
                effectiveAt: new Date(REPLACEMENT_DATE)
            });

            await createHistoricalConsent(user._id, previous._id, session);

            const consents = await register(user._id, [], session);

            assert.deepEqual(consents, []);

            assert.equal(
                await UserConsent.countDocuments({ user: user._id }).session(session),
                1
            );
        });
    });

    test('RLA-18 — Rejects invalid historical acceptances for superseded versions', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const previous = await createPublished(session);

            const current = await createPublished(session, {
                effectiveAt: new Date(REPLACEMENT_DATE)
            });

            await createHistoricalConsent(user._id, previous._id, session, {
                acceptedAt: new Date('1999-04-01T12:00:00.000Z')
            });

            await expectOperationalError(
                () => register(user._id, [], session),
                'LEGAL_ACCEPTANCE_REQUIRED',
                400,
                details => {
                    assert.ok(
                        details.missingDocumentIds.includes(current._id.toString())
                    );
                }
            );

            const consents = await register(user._id, [
                createAcceptance(current)
            ], session);

            assert.equal(consents.length, 1);
            assertConsent(consents[0], user, current);
        });
    });

    test('RLA-19 — Registers mandatory reacceptance of updated documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const previous = await createPublished(session);

            const current = await createPublished(session, {
                effectiveAt: new Date(REPLACEMENT_DATE),
                requiresReacceptance: true
            });

            await createHistoricalConsent(user._id, previous._id, session);

            await expectOperationalError(
                () => register(user._id, [], session),
                'LEGAL_ACCEPTANCE_REQUIRED',
                400
            );

            const consents = await register(user._id, [
                createAcceptance(current)
            ], session);

            assert.equal(consents.length, 1);
            assertConsent(consents[0], user, current);
        });
    });

    test('RLA-20 — Rejects previously registered document acceptances', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createPublished(session);

            await createHistoricalConsent(user._id, document._id, session);

            await expectOperationalError(
                () => register(user._id, [
                    createAcceptance(document)
                ], session),
                'DUPLICATE_LEGAL_ACCEPTANCE',
                400
            );

            assert.equal(
                await UserConsent.countDocuments({ user: user._id }).session(session),
                1
            );
        });
    });

    test('RLA-21 — Rejects acceptance of already satisfied obligations', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const previous = await createPublished(session);

            const current = await createPublished(session, {
                effectiveAt: new Date(REPLACEMENT_DATE)
            });

            await createHistoricalConsent(user._id, previous._id, session);

            await expectOperationalError(
                () => register(user._id, [
                    createAcceptance(current)
                ], session),
                'INVALID_LEGAL_ACCEPTANCE_DATA',
                400,
                details => {
                    assert.equal(
                        details.reason,
                        'LEGAL_OBLIGATION_ALREADY_SATISFIED'
                    );
                }
            );
        });
    });

    test('RLA-22 — Returns empty results for contexts without mandatory documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            const consents = await register(
                user._id, [], session, CONTEXTS.COMMUNITY
            );

            assert.deepEqual(consents, []);

            assert.equal(
                await UserConsent.countDocuments({ user: user._id }).session(session),
                0
            );
        });
    });

    // External transaction rollback
    test('RLA-23 — Rolls back registration after an external transaction error', async () => {
        assertTestDatabase();

        const session = await mongoose.startSession();

        let userId;
        let documentId;
        let consentId;

        try {
            await assert.rejects(
                () => session.withTransaction(async () => {
                    const user = await createUser(session);
                    const document = await createPublished(session);

                    const consents = await register(user._id, [
                        createAcceptance(document)
                    ], session);

                    assert.equal(consents.length, 1);

                    userId = user._id;
                    documentId = document._id;
                    consentId = consents[0]._id;

                    throw new Error('FORCED_REGISTRATION_ROLLBACK');
                }, TRANSACTION_OPTIONS),
                {
                    message: 'FORCED_REGISTRATION_ROLLBACK'
                }
            );
        } finally {
            await session.endSession();
        }

        assert.ok(userId);
        assert.ok(documentId);
        assert.ok(consentId);

        assert.equal(await User.findById(userId), null);
        assert.equal(await LegalDocument.findById(documentId), null);
        assert.equal(await UserConsent.findById(consentId), null);
    });

    test('RLA-24 — Commits independent transactions and closes their sessions', async (t) => {
        await withCommittedFixtures(async fixtures => {
            const user = await fixtures.createUser();
            const document = await fixtures.createDocument();

            const sessionSpy = t.mock.method(mongoose, 'startSession');

            const consents = await register(user._id, [
                createAcceptance(document)
            ], undefined);

            assert.equal(consents.length, 1);
            assertConsent(consents[0], user, document);

            const persisted = await UserConsent.findById(consents[0]._id);

            assert.ok(persisted);
            assertConsent(persisted, user, document);

            assert.equal(sessionSpy.mock.callCount(), 1);

            const session = await sessionSpy.mock.calls[0].result;

            assert.equal(session.inTransaction(), false);
            assert.equal(session.hasEnded, true);
        });
    });

    test('RLA-25 — Preserves satisfied obligations across independent transactions', async () => {
        await withCommittedFixtures(async fixtures => {
            const user = await fixtures.createUser();
            const document = await fixtures.createDocument();

            const firstResult = await register(user._id, [
                createAcceptance(document)
            ], undefined);

            assert.equal(firstResult.length, 1);

            const secondResult = await register(
                user._id, [], undefined
            );

            assert.deepEqual(secondResult, []);

            const persisted = await UserConsent.find({
                user: user._id
            });

            assert.equal(persisted.length, 1);
            assert.equal(
                persisted[0]._id.toString(),
                firstResult[0]._id.toString()
            );
        });
    });

    test('RLA-26 — Closes independent sessions after operational errors', async (t) => {
        await withCommittedFixtures(async fixtures => {
            const user = await fixtures.createUser();
            const document = await fixtures.createDocument();

            const sessionSpy = t.mock.method(mongoose, 'startSession');

            await expectOperationalError(
                () => register(user._id, [], undefined),
                'LEGAL_ACCEPTANCE_REQUIRED',
                400
            );

            assert.equal(
                await UserConsent.countDocuments({
                    user: user._id,
                    document: document._id
                }),
                0
            );

            assert.equal(sessionSpy.mock.callCount(), 1);

            const session = await sessionSpy.mock.calls[0].result;

            assert.equal(session.inTransaction(), false);
            assert.equal(session.hasEnded, true);
        });
    });

    test('RLA-27 — Rolls back real insertions after unexpected persistence errors', async (t) => {
        await withCommittedFixtures(async fixtures => {
            const user = await fixtures.createUser();
            const document = await fixtures.createDocument();

            const persistenceError = new Error(
                'SIMULATED_POST_INSERT_FAILURE'
            );

            const originalCreateMany = userConsentRepository.createMany;

            const sessionSpy = t.mock.method(mongoose, 'startSession');

            const persistenceMock = t.mock.method(
                userConsentRepository,
                'createMany',
                async (consentData, options) => {
                    // Perform real insertion within the transaction
                    const consents = await originalCreateMany(
                        consentData, options
                    );

                    assert.equal(consents.length, 1);
                    assert.equal(options.session.inTransaction(), true);

                    throw persistenceError;
                }
            );

            await assert.rejects(
                () => register(user._id, [
                    createAcceptance(document)
                ], undefined),
                error => error === persistenceError
            );

            assert.equal(persistenceMock.mock.callCount(), 1);

            assert.equal(
                await UserConsent.countDocuments({ user: user._id }),
                0
            );

            assert.ok(await User.findById(user._id));
            assert.ok(await LegalDocument.findById(document._id));

            const session = await sessionSpy.mock.calls[0].result;

            assert.equal(session.inTransaction(), false);
            assert.equal(session.hasEnded, true);
        });
    });

    test('RLA-28 — Commits acceptances through externally managed transactions', async () => {
        await withCommittedFixtures(async fixtures => {
            const session = await mongoose.startSession();

            let user;
            let document;
            let consent;

            try {
                await session.withTransaction(async () => {
                    user = await fixtures.createUser(session);
                    document = await fixtures.createDocument(session);

                    const consents = await register(user._id, [
                        createAcceptance(document)
                    ], session);

                    assert.equal(consents.length, 1);

                    consent = consents[0];

                    assert.equal(session.inTransaction(), true);
                    assert.equal(session.hasEnded, false);

                    // Uncommitted data remains isolated
                    assert.equal(
                        await UserConsent.findById(consent._id),
                        null
                    );
                }, TRANSACTION_OPTIONS);

                assert.equal(session.inTransaction(), false);
                assert.equal(session.hasEnded, false);

                const persisted = await UserConsent.findById(consent._id);

                assert.ok(await User.findById(user._id));
                assert.ok(await LegalDocument.findById(document._id));
                assert.ok(persisted);

                assertConsent(persisted, user, document);
            } finally {
                await session.endSession();
            }

            assert.equal(session.hasEnded, true);
        });
    });

    test('RLA-29 — Prevents concurrent duplicate legal acceptances', async () => {
        await withCommittedFixtures(async fixtures => {
            const user = await fixtures.createUser();
            const document = await fixtures.createDocument();

            // Each request creates its own independent transaction
            const results = await Promise.allSettled([
                register(user._id, [
                    createAcceptance(document)
                ], undefined),

                register(user._id, [
                    createAcceptance(document)
                ], undefined)
            ]);

            const successful = results.filter(
                result => result.status === 'fulfilled'
            );

            const rejected = results.filter(
                result => result.status === 'rejected'
            );

            assert.equal(successful.length, 1);
            assert.equal(rejected.length, 1);

            assert.equal(successful[0].value.length, 1);

            assert.equal(
                rejected[0].reason.code,
                'DUPLICATE_LEGAL_ACCEPTANCE'
            );

            assert.equal(rejected[0].reason.isOperational, true);

            const persisted = await UserConsent.find({
                user: user._id,
                document: document._id
            });

            assert.equal(persisted.length, 1);
            assertConsent(persisted[0], user, document);
        });
    });

    test('RLA-30 — Rolls back batch insertion after real duplicate key errors', async (t) => {
        await withCommittedFixtures(async fixtures => {
            const user = await fixtures.createUser();
            const document = await fixtures.createDocument();

            const originalCreateMany = userConsentRepository.createMany;

            const persistenceMock = t.mock.method(
                userConsentRepository,
                'createMany',
                async (consentData, options) => {
                    // Force a real unique index violation
                    return originalCreateMany([
                        consentData[0],
                        { ...consentData[0] }
                    ], options);
                }
            );

            await expectOperationalError(
                () => register(user._id, [
                    createAcceptance(document)
                ], undefined),
                'DUPLICATE_LEGAL_ACCEPTANCE',
                400
            );

            assert.equal(persistenceMock.mock.callCount(), 1);

            // Verify that the entire batch was rolled back
            assert.equal(
                await UserConsent.countDocuments({
                    user: user._id,
                    document: document._id
                }),
                0
            );

            assert.ok(await User.findById(user._id));
            assert.ok(await LegalDocument.findById(document._id));
        });
    });






});