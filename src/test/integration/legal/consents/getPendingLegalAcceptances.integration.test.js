import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import mongoose from 'mongoose';

import User from '../../../../models/user/user.model.js';
import LegalDocument from '../../../../models/legal/legalDocument.model.js';
import UserConsent from '../../../../models/legal/userConsent.model.js';

import { userRepository } from '../../../../repositories/user/user.repository.js';
import { legalDocumentRepository } from '../../../../repositories/legal/legalDocument.repository.js';
import { userConsentRepository } from '../../../../repositories/legal/userConsent.repository.js';

import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';

import { getPendingLegalAcceptancesService } from '../../../../services/legal/consents/getPendingLegalAcceptances.service.js';

import {
    connectTestDatabase,
    assertTestDatabase,
    initializeTestIndexes,
    disconnectTestDatabase
} from '../../../helpers/testDatabase.js';

// ========================================
// TEST CONFIGURATION
// ========================================

const CONTEXT = LEGAL_CONTEXTS.ACCOUNT_ACCESS;
const OTHER_CONTEXT = LEGAL_CONTEXTS.COURSE_PURCHASE;
const TYPE = LEGAL_DOCUMENT_TYPES.TERMS_AND_CONDITIONS;
const OTHER_TYPE = LEGAL_DOCUMENT_TYPES.PRIVACY_POLICY;

const REFERENCE_DATE = new Date('2000-01-01T00:00:00.000Z');
const EMPTY_DATE = new Date('1900-01-01T00:00:00.000Z');
const FIRST_DATE = new Date('1999-01-01T00:00:00.000Z');
const FIRST_ACCEPTANCE = new Date('1999-02-01T00:00:00.000Z');
const SECOND_DATE = new Date('1999-03-01T00:00:00.000Z');
const SECOND_ACCEPTANCE = new Date('1999-04-01T00:00:00.000Z');
const THIRD_DATE = new Date('1999-05-01T00:00:00.000Z');
const THIRD_ACCEPTANCE = new Date('1999-06-01T00:00:00.000Z');

const TRANSACTION_OPTIONS = {
    readPreference: 'primary',
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' }
};

let sequence = 0;

// ========================================
// TEST FIXTURES
// ========================================

const optionsFor = (session) => session ? { session } : {};

const createUser = async (session, overrides = {}) => {
    return userRepository.create({
        first_name: 'Legal',
        last_name: 'Tester',
        birthDate: new Date('1970-01-01T00:00:00.000Z'),
        email: `gpla-${randomUUID()}@example.com`,
        isActive: true,
        ...overrides
    }, optionsFor(session));
};

const createDocument = async (session, overrides = {}) => {
    const [document] = await LegalDocument.create([{
        type: TYPE,
        version: `${Date.now()}.${randomInt(100000, 999999)}.${++sequence}`,
        status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
        translations: {
            es: {
                title: 'Documento legal',
                content: 'Contenido legal de prueba.'
            }
        },
        defaultLanguage: 'es',
        requiresAcceptance: true,
        requiresReacceptance: false,
        applicableContexts: [CONTEXT],
        publishedAt: FIRST_DATE,
        effectiveAt: FIRST_DATE,
        ...overrides
    }], optionsFor(session));

    return document;
};

const createConsent = async (session, user, document, overrides = {}) => {
    return userConsentRepository.create({
        user: user._id,
        document: document._id,
        acceptedAt: FIRST_ACCEPTANCE,
        context: CONTEXT,
        language: 'es',
        ...overrides
    }, optionsFor(session));
};

const createLaterDocument = (session, date, overrides = {}) => createDocument(session, {
    publishedAt: date,
    effectiveAt: date,
    ...overrides
});

// ========================================
// TEST HELPERS
// ========================================

const getPending = (userId, session, context = CONTEXT, referenceDate = REFERENCE_DATE) =>
    getPendingLegalAcceptancesService(userId, context, { referenceDate, session });

const ids = (documents) => documents.map(document => document._id.toString());

const assertPending = (actual, expected) => {
    assert.deepEqual(ids(actual), ids(expected));
};

const hasError = (code, statusCode) => error => {
    assert.equal(error.code, code);
    assert.equal(error.statusCode, statusCode);
    assert.equal(error.isOperational, true);
    return true;
};

// Roll back all transactional fixtures
const withTestTransaction = async (callback) => {
    assertTestDatabase();
    const session = await mongoose.startSession();

    try {
        session.startTransaction(TRANSACTION_OPTIONS);
        return await callback(session);
    } finally {
        try {
            if (session.inTransaction()) await session.abortTransaction();
        } finally {
            await session.endSession();
        }
    }
};

// ========================================
// INTEGRATION TEST SUITE
// ========================================

describe('GPLA — Get pending legal acceptances integration', { concurrency: false }, () => {

    before(async () => {
        await connectTestDatabase();
        assertTestDatabase();
        await initializeTestIndexes([User, LegalDocument, UserConsent]);
    });

    after(async () => {
        await disconnectTestDatabase();
    });

    // GPLA-01
    it('GPLA-01 — Rejects invalid user identifiers before repository access', async (t) => {
        const findUser = t.mock.method(userRepository, 'findById');
        const startSession = t.mock.method(mongoose, 'startSession');

        for (const userId of [undefined, null, '', 'invalid', 'a'.repeat(23), 'g'.repeat(24), 123, {}, []]) {
            await assert.rejects(getPending(userId), hasError('INVALID_ID', 400));
        }

        assert.equal(findUser.mock.callCount(), 0);
        assert.equal(startSession.mock.callCount(), 0);
    });

    // GPLA-02
    it('GPLA-02 — Rejects invalid legal contexts before repository access', async (t) => {
        const findUser = t.mock.method(userRepository, 'findById');
        const userId = new mongoose.Types.ObjectId();

        for (const context of [null, '', 'UNKNOWN_CONTEXT', 'account_access', 1, {}]) {
            await assert.rejects(getPending(userId, undefined, context), hasError('INVALID_LEGAL_CONTEXT', 400));
        }

        await assert.rejects(
            getPendingLegalAcceptancesService(userId),
            hasError('INVALID_LEGAL_CONTEXT', 400)
        );

        assert.equal(findUser.mock.callCount(), 0);
    });

    // GPLA-03
    it('GPLA-03 — Rejects invalid or future reference dates', async (t) => {
        const findUser = t.mock.method(userRepository, 'findById');
        const userId = new mongoose.Types.ObjectId();

        for (const referenceDate of [null, '2000-01-01', 0, new Date(NaN), new Date(Date.now() + 86400000)]) {
            await assert.rejects(
                getPending(userId, undefined, CONTEXT, referenceDate),
                TypeError
            );
        }

        assert.equal(findUser.mock.callCount(), 0);
    });

    // GPLA-04
    it('GPLA-04 — Rejects an external session without an active transaction', async (t) => {
        const findUser = t.mock.method(userRepository, 'findById');
        const session = await mongoose.startSession();

        try {
            await assert.rejects(
                getPending(new mongoose.Types.ObjectId(), session),
                /transacción activa/
            );

            assert.equal(findUser.mock.callCount(), 0);
            assert.equal(session.inTransaction(), false);
            assert.equal(session.hasEnded, false);
        } finally {
            await session.endSession();
        }
    });

    // GPLA-05
    it('GPLA-05 — Rejects nonexistent users', async () => {
        await withTestTransaction(async session => {
            await assert.rejects(
                getPending(new mongoose.Types.ObjectId(), session),
                hasError('USER_NOT_FOUND', 404)
            );
        });
    });

    // GPLA-06
    it('GPLA-06 — Rejects disabled users before resolving documents', async (t) => {
        await withTestTransaction(async session => {
            const user = await createUser(session, { isActive: false });
            const findDocuments = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');

            await assert.rejects(
                getPending(user._id, session),
                hasError('ACCOUNT_DISABLED', 403)
            );

            assert.equal(findDocuments.mock.callCount(), 0);
        });
    });

    // GPLA-07
    it('GPLA-07 — Returns an empty array when the context has no required documents', async (t) => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const findConsents = t.mock.method(userConsentRepository, 'findByUserAndDocuments');

            assert.deepEqual(
                await getPending(user._id, session, CONTEXT, EMPTY_DATE),
                []
            );

            assert.equal(findConsents.mock.callCount(), 0);
        });
    });

    // GPLA-08
    it('GPLA-08 — Rejects unavailable statically required documents', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            await assert.rejects(
                getPending(user._id, session, LEGAL_CONTEXTS.REGISTRATION, EMPTY_DATE),
                error => {
                    hasError('LEGAL_DOCUMENT_NOT_AVAILABLE', 503)(error);
                    assert.equal(error.details.context, LEGAL_CONTEXTS.REGISTRATION);
                    assert.ok(error.details.missingTypes.includes(TYPE));
                    return true;
                }
            );
        });
    });

    // GPLA-09
    it('GPLA-09 — Returns mandatory documents without previous consent', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            assertPending(await getPending(user._id, session), [document]);
        });
    });

    // GPLA-10
    it('GPLA-10 — Returns multiple pending documents in deterministic type order', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const first = await createDocument(session);
            const second = await createDocument(session, { type: OTHER_TYPE });
            const expected = [first, second].sort((a, b) => a.type.localeCompare(b.type));

            assertPending(await getPending(user._id, session), expected);
        });
    });

    // GPLA-11
    it('GPLA-11 — Excludes informational documents and drafts', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            await createDocument(session, {
                type: OTHER_TYPE,
                requiresAcceptance: false
            });

            await createDocument(session, {
                type: LEGAL_DOCUMENT_TYPES.COOKIE_POLICY,
                status: LEGAL_DOCUMENT_STATUS.DRAFT,
                publishedAt: undefined,
                effectiveAt: undefined
            });

            assertPending(await getPending(user._id, session), [document]);
        });
    });

    // GPLA-12
    it('GPLA-12 — Recognizes consent for the current document version', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            await createConsent(session, user, document);

            assertPending(await getPending(user._id, session), []);
        });
    });

    // GPLA-13
    it('GPLA-13 — Preserves valid historical consent after archival without reacceptance', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session, {
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED,
                archivedAt: SECOND_DATE
            });

            await createConsent(session, user, historical);
            await createLaterDocument(session, SECOND_DATE);

            assertPending(await getPending(user._id, session), []);
        });
    });

    // GPLA-14
    it('GPLA-14 — Requires acceptance when the new version demands reacceptance', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session);

            await createConsent(session, user, historical);

            const current = await createLaterDocument(session, SECOND_DATE, {
                requiresReacceptance: true
            });

            assertPending(await getPending(user._id, session), [current]);
        });
    });

    // GPLA-15
    it('GPLA-15 — Preserves unsatisfied intermediate reacceptance requirements', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session);

            await createConsent(session, user, historical);
            await createLaterDocument(session, SECOND_DATE, { requiresReacceptance: true });

            const current = await createLaterDocument(session, THIRD_DATE);

            assertPending(await getPending(user._id, session), [current]);
        });
    });

    // GPLA-16
    it('GPLA-16 — Satisfies intermediate requirements through valid later consent', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            await createDocument(session);

            const intermediate = await createLaterDocument(session, SECOND_DATE, {
                requiresReacceptance: true
            });

            await createConsent(session, user, intermediate, {
                acceptedAt: SECOND_ACCEPTANCE
            });

            await createLaterDocument(session, THIRD_DATE);

            assertPending(await getPending(user._id, session), []);
        });
    });

    // GPLA-17
    it('GPLA-17 — Rejects consent registered for a superseded version', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session);
            const current = await createLaterDocument(session, SECOND_DATE);

            await createConsent(session, user, historical, {
                acceptedAt: SECOND_DATE
            });

            assertPending(await getPending(user._id, session), [current]);
        });
    });

    // GPLA-18
    it('GPLA-18 — Resolves historical supersession globally across contexts', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session);

            await createLaterDocument(session, SECOND_DATE, {
                applicableContexts: [OTHER_CONTEXT]
            });

            await createConsent(session, user, historical, {
                acceptedAt: SECOND_ACCEPTANCE
            });

            const current = await createLaterDocument(session, THIRD_DATE);

            assertPending(await getPending(user._id, session), [current]);
        });
    });

    // GPLA-19
    it('GPLA-19 — Ignores future and cancelled document versions', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const current = await createDocument(session);

            await createDocument(session, {
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED,
                publishedAt: SECOND_DATE,
                effectiveAt: THIRD_DATE,
                archivedAt: SECOND_ACCEPTANCE,
                requiresReacceptance: true
            });

            const futureDate = new Date('2001-01-01T00:00:00.000Z');

            await createLaterDocument(session, futureDate, {
                requiresReacceptance: true
            });

            assertPending(await getPending(user._id, session), [current]);
        });
    });

    // GPLA-20
    it('GPLA-20 — Recognizes valid consent across authorized contexts', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session, {
                applicableContexts: [CONTEXT, OTHER_CONTEXT]
            });

            await createConsent(session, user, document, {
                context: OTHER_CONTEXT
            });

            assertPending(await getPending(user._id, session), []);
        });
    });

    // GPLA-21
    it('GPLA-21 — Ignores consent with an unavailable document language', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            await createConsent(session, user, document, { language: 'en' });

            assertPending(await getPending(user._id, session), [document]);
        });
    });

    // GPLA-22
    it('GPLA-22 — Ignores consent belonging to another user', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const otherUser = await createUser(session);
            const document = await createDocument(session);

            await createConsent(session, otherUser, document);

            assertPending(await getPending(user._id, session), [document]);
            assertPending(await getPending(otherUser._id, session), []);
        });
    });

    // GPLA-23
    it('GPLA-23 — Ignores consent registered after the evaluation date', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            await createConsent(session, user, document, {
                acceptedAt: THIRD_ACCEPTANCE
            });

            assertPending(
                await getPending(user._id, session, CONTEXT, SECOND_DATE),
                [document]
            );

            assertPending(await getPending(user._id, session), []);
        });
    });

    // GPLA-24
    it('GPLA-24 — Normalizes identifiers and retrieves all relevant history in the same session', async (t) => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session);

            const intermediate = await createLaterDocument(session, SECOND_DATE, {
                applicableContexts: [OTHER_CONTEXT]
            });

            const current = await createLaterDocument(session, THIRD_DATE);

            const unrelated = await createDocument(session, {
                type: OTHER_TYPE,
                requiresAcceptance: false
            });

            const findUser = t.mock.method(userRepository, 'findById');
            const findDocuments = t.mock.method(legalDocumentRepository, 'findEffectivenessCandidates');
            const findConsents = t.mock.method(userConsentRepository, 'findByUserAndDocuments');
            const normalizedId = user._id.toString();

            assertPending(
                await getPending(`  ${normalizedId.toUpperCase()}  `, session),
                [current]
            );

            assert.equal(findUser.mock.callCount(), 1);
            assert.equal(findUser.mock.calls[0].arguments[0], normalizedId);
            assert.equal(findUser.mock.calls[0].arguments[1].session, session);
            assert.equal(findDocuments.mock.callCount(), 2);

            for (const call of findDocuments.mock.calls) {
                assert.equal(call.arguments[0].session, session);
            }

            assert.equal(findConsents.mock.callCount(), 1);

            const [userId, documentIds, options] = findConsents.mock.calls[0].arguments;

            assert.equal(userId, normalizedId);
            assert.equal(options.session, session);
            assert.equal(new Set(documentIds).size, documentIds.length);

            for (const document of [historical, intermediate, current]) {
                assert.ok(documentIds.includes(document._id.toString()));
            }

            assert.ok(!documentIds.includes(unrelated._id.toString()));
        });
    });

    // GPLA-25
    it('GPLA-25 — Does not create or modify consent records', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);
            const existing = await createConsent(session, user, document);
            const pendingDocument = await createDocument(session, { type: OTHER_TYPE });

            const beforeRecords = await UserConsent.find(
                { user: user._id }, null, { session }
            ).lean();

            assertPending(await getPending(user._id, session), [pendingDocument]);

            const afterRecords = await UserConsent.find(
                { user: user._id }, null, { session }
            ).lean();

            assert.deepEqual(afterRecords, beforeRecords);
            assert.equal(afterRecords.length, 1);
            assert.equal(afterRecords[0]._id.toString(), existing._id.toString());
        });
    });

    // GPLA-26
    it('GPLA-26 — Preserves external transaction isolation and ownership', async () => {
        let userId;
        let documentId;

        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            userId = user._id;
            documentId = document._id;

            assertPending(await getPending(userId, session), [document]);
            assert.equal(session.inTransaction(), true);
            assert.equal(session.hasEnded, false);

            assert.equal(await User.findById(userId), null);
            assert.equal(await LegalDocument.findById(documentId), null);
        });

        assert.equal(await User.findById(userId), null);
        assert.equal(await LegalDocument.findById(documentId), null);
    });

    // GPLA-27
    it('GPLA-27 — Propagates unexpected repository errors without closing the external session', async (t) => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const unexpectedError = new Error('Unexpected repository failure');

            t.mock.method(
                legalDocumentRepository,
                'findEffectivenessCandidates',
                async () => {
                    throw unexpectedError;
                }
            );

            await assert.rejects(
                getPending(user._id, session),
                error => error === unexpectedError
            );

            assert.equal(session.inTransaction(), true);
            assert.equal(session.hasEnded, false);
        });
    });

    // GPLA-28
    it('GPLA-28 — Uses and closes an internal transaction for committed data', async (t) => {
        assertTestDatabase();

        const userId = new mongoose.Types.ObjectId();
        const documentId = new mongoose.Types.ObjectId();
        const originalStartSession = mongoose.startSession.bind(mongoose);
        const sessions = [];

        try {
            const user = await createUser(undefined, { _id: userId });
            const document = await createDocument(undefined, { _id: documentId });

            t.mock.method(mongoose, 'startSession', async (...args) => {
                const session = await originalStartSession(...args);
                sessions.push(session);
                return session;
            });

            assertPending(await getPending(user._id), [document]);
            assert.equal(sessions.length, 1);
            assert.equal(sessions[0].inTransaction(), false);
            assert.equal(sessions[0].hasEnded, true);
        } finally {
            assertTestDatabase();

            await UserConsent.deleteMany({
                user: userId,
                document: documentId
            });

            await LegalDocument.deleteOne({ _id: documentId });
            await User.deleteOne({ _id: userId });
        }
    });

    // GPLA-29
    it('GPLA-29 — Closes the internal transaction after an operational failure', async (t) => {
        const originalStartSession = mongoose.startSession.bind(mongoose);
        const sessions = [];

        t.mock.method(mongoose, 'startSession', async (...args) => {
            const session = await originalStartSession(...args);
            sessions.push(session);
            return session;
        });

        await assert.rejects(
            getPending(new mongoose.Types.ObjectId()),
            hasError('USER_NOT_FOUND', 404)
        );

        assert.equal(sessions.length, 1);
        assert.equal(sessions[0].inTransaction(), false);
        assert.equal(sessions[0].hasEnded, true);
    });

    // GPLA-30
    it('GPLA-30 — Does not reactivate older versions after the latest version is archived', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);

            await createDocument(session);

            await createLaterDocument(session, SECOND_DATE, {
                status: LEGAL_DOCUMENT_STATUS.ARCHIVED,
                archivedAt: THIRD_DATE
            });

            assertPending(await getPending(user._id, session), []);
        });
    });

    // GPLA-31
    it('GPLA-31 — Ignores consent recorded in an unauthorized context', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const document = await createDocument(session);

            await createConsent(session, user, document, {
                context: OTHER_CONTEXT
            });

            assertPending(await getPending(user._id, session), [document]);
        });
    });

    // GPLA-32
    it('GPLA-32 — Resolves the exact start of document effectiveness', async () => {
        await withTestTransaction(async session => {
            const user = await createUser(session);
            const historical = await createDocument(session);

            await createConsent(session, user, historical);

            const current = await createLaterDocument(session, SECOND_DATE, {
                requiresReacceptance: true
            });

            assertPending(
                await getPending(user._id, session, CONTEXT, new Date(SECOND_DATE.getTime() - 1)),
                []
            );

            assertPending(
                await getPending(user._id, session, CONTEXT, SECOND_DATE),
                [current]
            );
        });
    });
});