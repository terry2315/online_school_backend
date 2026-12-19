import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import User from '../../../../models/user/user.model.js';
import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';

import { userRepository } from '../../../../repositories/user/user.repository.js';
import { userConsentRepository } from '../../../../repositories/legal/userConsent.repository.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { getUserLegalAcceptancesService } from '../../../../services/legal/consents/getUserLegalAcceptances.service.js';

import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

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
const PUBLICATION_DATE = new Date('1999-01-01T12:00:00.000Z');
const ACCEPTANCE_DATE = new Date('1999-02-01T12:00:00.000Z');

let documentSequence = 0;

const TRANSACTION_OPTIONS = Object.freeze({
    readPreference: 'primary',
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' }
});

// Execute isolated testing transaction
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

// Create legal document
const createDocument = async (session, overrides = {}) => {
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
const createConsent = async (userId, documentId, session, overrides = {}) => {
    assertTestDatabase();

    return userConsentRepository.create({
        user: userId,
        document: documentId,
        acceptedAt: new Date(ACCEPTANCE_DATE),
        context: CONTEXTS.REGISTRATION,
        language: 'es',
        ...overrides
    }, { session });
};

// Retrieve user acceptance history
const getHistory = (userId, session, query = {}) => {
    return getUserLegalAcceptancesService(userId, query, { session });
};

// Build expected acceptance response
const expectedAcceptance = (consent, document) => ({
    _id: consent._id.toString(),
    documentId: consent.document.toString(),
    acceptedAt: consent.acceptedAt,
    context: consent.context,
    language: consent.language,
    document: document ? {
        type: document.type,
        version: document.version,
        currentStatus: document.status
    } : null
});

// Assert operational error
const expectOperationalError = (action, code, statusCode) => {
    return assert.rejects(action, error => {
        assert.equal(error.name, 'AppError');
        assert.equal(error.code, code);
        assert.equal(error.statusCode, statusCode);
        assert.equal(error.isOperational, true);
        return true;
    });
};

// Get user legal acceptances integration
describe('GULA — Get user legal acceptances integration', {
    concurrency: false
}, () => {

    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([User, LegalDocument, UserConsent]);
    });

    after(async () => {
        if (mongoose.connection.readyState === 1) {
            await disconnectTestDatabase();
        }
    });

    // Input validation
    test('GULA-01 — Rejects invalid user identifiers before repository access', async (t) => {
        const findSpy = t.mock.method(userRepository, 'findById');

        for (const userId of [null, undefined, '', 'invalid', 123, {}, []]) {
            await expectOperationalError(
                () => getHistory(userId),
                'INVALID_ID',
                400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
    });

    test('GULA-02 — Rejects invalid queries before repository access', async (t) => {
        const findSpy = t.mock.method(userRepository, 'findById');
        const userId = new mongoose.Types.ObjectId();

        for (const query of [
            null, [], { page: 0 }, { limit: 101 },
            { userId: 'unauthorized' }, { $where: 'true' }
        ]) {
            await expectOperationalError(
                () => getHistory(userId, undefined, query),
                'INVALID_DATA',
                400
            );
        }

        assert.equal(findSpy.mock.callCount(), 0);
    });

    test('GULA-03 — Rejects nonexistent users', async () => {
        await withTestTransaction(async session => {
            await expectOperationalError(
                () => getHistory(new mongoose.Types.ObjectId(), session),
                'USER_NOT_FOUND',
                404
            );
        });
    });

    // History retrieval
    test('GULA-04 — Returns empty history with default pagination', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            assert.deepEqual(await getHistory(user._id, session), {
                acceptances: [],
                pagination: {
                    page: 1,
                    limit: 20,
                    total: 0,
                    totalPages: 0,
                    hasNextPage: false,
                    hasPreviousPage: false
                }
            });
        });
    });

    test('GULA-05 — Returns acceptance history with document metadata', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session, {
                applicableContexts: [CONTEXTS.REGISTRATION, CONTEXTS.COMMUNITY]
            });

            const consent = await createConsent(user._id, document._id, session, {
                context: CONTEXTS.COMMUNITY,
                language: 'en'
            });

            const result = await getHistory(user._id, session);

            assert.deepEqual(result.acceptances, [
                expectedAcceptance(consent, document)
            ]);

            assert.equal(result.pagination.total, 1);
            assert.equal(Object.hasOwn(result.acceptances[0].document, 'translations'), false);
            assert.equal(Object.hasOwn(result.acceptances[0], 'user'), false);
        });
    });

    test('GULA-06 — Preserves acceptance history for archived documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            const document = await createDocument(session, {
                status: STATUS.ARCHIVED,
                archivedAt: new Date('1999-06-01T12:00:00.000Z')
            });

            const consent = await createConsent(user._id, document._id, session);
            const result = await getHistory(user._id, session);

            assert.deepEqual(result.acceptances, [
                expectedAcceptance(consent, document)
            ]);

            assert.equal(
                result.acceptances[0].document.currentStatus,
                STATUS.ARCHIVED
            );
        });
    });

    test('GULA-07 — Preserves history with missing document references', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const documentId = new mongoose.Types.ObjectId();
            const consent = await createConsent(user._id, documentId, session);

            const result = await getHistory(user._id, session);

            assert.deepEqual(result.acceptances, [
                expectedAcceptance(consent, null)
            ]);

            assert.equal(result.pagination.total, 1);
        });
    });

    // User isolation
    test('GULA-08 — Returns only acceptances belonging to the requested user', async () => {
        await withTestTransaction(async session => {
            const firstUser = await createUser(session);
            const secondUser = await createUser(session);
            const document = await createDocument(session);

            const firstConsent = await createConsent(firstUser._id, document._id, session);
            const secondConsent = await createConsent(secondUser._id, document._id, session);

            const firstResult = await getHistory(firstUser._id, session);
            const secondResult = await getHistory(secondUser._id, session);

            assert.deepEqual(firstResult.acceptances, [
                expectedAcceptance(firstConsent, document)
            ]);

            assert.deepEqual(secondResult.acceptances, [
                expectedAcceptance(secondConsent, document)
            ]);

            assert.equal(firstResult.pagination.total, 1);
            assert.equal(secondResult.pagination.total, 1);
        });
    });

    // Deterministic ordering
    test('GULA-09 — Orders acceptances by date and identifier descending', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const firstDocument = await createDocument(session);
            const secondDocument = await createDocument(session);
            const thirdDocument = await createDocument(session);

            const oldest = await createConsent(user._id, firstDocument._id, session);

            const sameDate = new Date('1999-03-01T12:00:00.000Z');

            const second = await createConsent(user._id, secondDocument._id, session, {
                acceptedAt: sameDate
            });

            const third = await createConsent(user._id, thirdDocument._id, session, {
                acceptedAt: sameDate
            });

            const tiedIds = [second._id.toString(), third._id.toString()].sort().reverse();

            const result = await getHistory(user._id, session);

            assert.deepEqual(
                result.acceptances.map(consent => consent._id),
                [...tiedIds, oldest._id.toString()]
            );
        });
    });

    // Pagination
    test('GULA-10 — Returns deterministic pages and pagination metadata', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const expectedIds = [];

            for (let index = 1; index <= 3; index++) {
                const document = await createDocument(session);
                const consent = await createConsent(user._id, document._id, session, {
                    acceptedAt: new Date(Date.UTC(1999, 1, index, 12))
                });

                expectedIds.unshift(consent._id.toString());
            }

            const first = await getHistory(user._id, session, { page: 1, limit: 2 });
            const second = await getHistory(user._id, session, { page: 2, limit: 2 });
            const beyond = await getHistory(user._id, session, { page: 3, limit: 2 });

            assert.deepEqual(first.acceptances.map(consent => consent._id), expectedIds.slice(0, 2));
            assert.deepEqual(second.acceptances.map(consent => consent._id), expectedIds.slice(2));
            assert.deepEqual(beyond.acceptances, []);

            assert.deepEqual(first.pagination, {
                page: 1,
                limit: 2,
                total: 3,
                totalPages: 2,
                hasNextPage: true,
                hasPreviousPage: false
            });

            assert.deepEqual(second.pagination, {
                page: 2,
                limit: 2,
                total: 3,
                totalPages: 2,
                hasNextPage: false,
                hasPreviousPage: true
            });

            assert.equal(beyond.pagination.total, 3);
            assert.equal(beyond.pagination.totalPages, 2);
            assert.equal(beyond.pagination.hasNextPage, false);
            assert.equal(beyond.pagination.hasPreviousPage, true);
        });
    });

    test('GULA-11 — Normalizes user identifiers and pagination strings', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            const result = await getHistory(
                ` ${user._id.toString().toUpperCase()} `,
                session,
                { page: '2', limit: '10' }
            );

            assert.deepEqual(result.acceptances, []);

            assert.deepEqual(result.pagination, {
                page: 2,
                limit: 10,
                total: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPreviousPage: false
            });
        });
    });

    // Historical audit access
    test('GULA-12 — Preserves acceptance history for disabled users', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session, { isActive: false });
            const document = await createDocument(session);
            const consent = await createConsent(user._id, document._id, session);

            const result = await getHistory(user._id, session);

            assert.deepEqual(result.acceptances, [
                expectedAcceptance(consent, document)
            ]);

            assert.equal(result.pagination.total, 1);
        });
    });

    // Query efficiency and session propagation
    test('GULA-13 — Retrieves document metadata in one batch and propagates sessions', async (t) => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const documents = [];

            for (let index = 0; index < 3; index++) {
                const document = await createDocument(session);
                documents.push(document);
                await createConsent(user._id, document._id, session);
            }

            const userSpy = t.mock.method(userRepository, 'findById');
            const historySpy = t.mock.method(userConsentRepository, 'findByUser');
            const countSpy = t.mock.method(userConsentRepository, 'countByUser');
            const metadataSpy = t.mock.method(legalDocumentRepository, 'findMetadataByIds');

            const result = await getHistory(user._id, session);

            assert.equal(result.acceptances.length, 3);
            assert.equal(userSpy.mock.callCount(), 1);
            assert.equal(historySpy.mock.callCount(), 1);
            assert.equal(countSpy.mock.callCount(), 1);
            assert.equal(metadataSpy.mock.callCount(), 1);

            assert.equal(userSpy.mock.calls[0].arguments[1].session, session);
            assert.equal(historySpy.mock.calls[0].arguments[2].session, session);
            assert.equal(countSpy.mock.calls[0].arguments[1].session, session);
            assert.equal(metadataSpy.mock.calls[0].arguments[1].session, session);

            assert.deepEqual(
                new Set(metadataSpy.mock.calls[0].arguments[0]),
                new Set(documents.map(document => document._id.toString()))
            );
        });
    });

    test('GULA-14 — Preserves external transaction isolation and ownership', async () => {
        let userId;
        let consentId;
        let documentId;

        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);
            const consent = await createConsent(user._id, document._id, session);

            userId = user._id;
            consentId = consent._id;
            documentId = document._id;

            const result = await getHistory(userId, session);

            assert.equal(result.acceptances.length, 1);
            assert.equal(session.inTransaction(), true);
            assert.equal(session.hasEnded, false);

            await expectOperationalError(
                () => getHistory(userId),
                'USER_NOT_FOUND',
                404
            );
        });

        assert.equal(await User.findById(userId), null);
        assert.equal(await UserConsent.findById(consentId), null);
        assert.equal(await LegalDocument.findById(documentId), null);
    });

    // Error propagation
    test('GULA-15 — Propagates unexpected repository errors', async (t) => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const persistenceError = new Error('SIMULATED_HISTORY_QUERY_FAILURE');

            const historyMock = t.mock.method(
                userConsentRepository,
                'findByUser',
                async () => { throw persistenceError; }
            );

            const countSpy = t.mock.method(userConsentRepository, 'countByUser');

            await assert.rejects(
                () => getHistory(user._id, session),
                error => error === persistenceError
            );

            assert.equal(historyMock.mock.callCount(), 1);
            assert.equal(countSpy.mock.callCount(), 0);
        });
    });

    // Independent read
    test('GULA-16 — Retrieves committed acceptance history without a session', async () => {
        assertTestDatabase();

        const userId = new mongoose.Types.ObjectId();
        const documentId = new mongoose.Types.ObjectId();

        try {
            const user = await createUser(undefined, { _id: userId });
            const document = await createDocument(undefined, { _id: documentId });
            const consent = await createConsent(user._id, document._id, undefined);

            const result = await getUserLegalAcceptancesService(userId);

            assert.deepEqual(result.acceptances, [
                expectedAcceptance(consent, document)
            ]);

            assert.equal(result.pagination.total, 1);
        } finally {
            assertTestDatabase();

            await UserConsent.deleteMany({ user: userId });
            await LegalDocument.deleteOne({ _id: documentId });
            await User.deleteOne({ _id: userId });

            assert.equal(await UserConsent.countDocuments({ user: userId }), 0);
            assert.equal(await LegalDocument.findById(documentId), null);
            assert.equal(await User.findById(userId), null);
        }
    });
});