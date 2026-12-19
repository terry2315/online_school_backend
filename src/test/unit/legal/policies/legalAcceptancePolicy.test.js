import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';
import { isLegalAcceptanceSatisfied, getPendingLegalDocuments } from '../../../../services/legal/common/legalAcceptancePolicy.utils.js';

// Test configuration
const TYPES = LEGAL_DOCUMENT_TYPES;
const STATUS = LEGAL_DOCUMENT_STATUS;
const CONTEXTS = LEGAL_CONTEXTS;

const REFERENCE_DATE = new Date('2026-12-15T12:00:00.000Z');

let documentSequence = 0;

// Legal document factory
const createDocument = (overrides = {}) => ({
    _id: (++documentSequence).toString(16).padStart(24, '0'),
    type: TYPES.TERMS_AND_CONDITIONS,
    version: '1.0.0',
    status: STATUS.PUBLISHED,
    publishedAt: new Date('2026-01-01T12:00:00.000Z'),
    effectiveAt: new Date('2026-01-01T12:00:00.000Z'),
    archivedAt: null,
    requiresAcceptance: true,
    requiresReacceptance: false,
    applicableContexts: [CONTEXTS.REGISTRATION],
    translations: {
        es: {
            title: 'Documento legal',
            content: 'Contenido legal para pruebas.'
        }
    },
    defaultLanguage: 'es',
    ...overrides
});

// Consent factory
const createConsent = (document, overrides = {}) => ({
    user: '507f1f77bcf86cd799439011',
    document: document._id,
    acceptedAt: new Date('2026-02-01T12:00:00.000Z'),
    context: CONTEXTS.REGISTRATION,
    language: 'es',
    ...overrides
});

// Acceptance evaluation
const isSatisfied = (
    requiredDocument,
    documents = [],
    consents = [],
    context = CONTEXTS.REGISTRATION,
    referenceDate = REFERENCE_DATE
) => isLegalAcceptanceSatisfied(
    requiredDocument,
    documents,
    consents,
    context,
    referenceDate
);

// Pending document evaluation
const getPending = (
    requiredDocuments,
    documents = [],
    consents = [],
    context = CONTEXTS.REGISTRATION,
    referenceDate = REFERENCE_DATE
) => getPendingLegalDocuments(
    requiredDocuments,
    documents,
    consents,
    context,
    referenceDate
);

// Legal acceptance policy tests
describe('LAP — Legal acceptance policy', () => {

    test('LAP-01 — Informational documents do not require acceptance', () => {
        const document = createDocument({
            requiresAcceptance: false
        });

        assert.equal(isSatisfied(document), true);
    });

    test('LAP-02 — Detects mandatory documents without previous consents', () => {
        const document = createDocument();

        assert.equal(isSatisfied(document, [document], []), false);
    });

    test('LAP-03 — Recognizes acceptance of the current version', () => {
        const document = createDocument({
            requiresReacceptance: true
        });

        const consent = createConsent(document);

        assert.equal(
            isSatisfied(document, [document], [consent]),
            true
        );
    });

    test('LAP-04 — Recognizes valid historical consent without reacceptance', () => {
        const previous = createDocument();

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const consent = createConsent(previous);

        assert.equal(
            isSatisfied(current, [previous, current], [consent]),
            true
        );
    });

    test('LAP-05 — Requires acceptance when the current version demands reacceptance', () => {
        const previous = createDocument();

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z'),
            requiresReacceptance: true
        });

        const consent = createConsent(previous);

        assert.equal(
            isSatisfied(current, [previous, current], [consent]),
            false
        );
    });

    test('LAP-06 — Ignores consents belonging to another document type', () => {
        const terms = createDocument();

        const privacy = createDocument({
            type: TYPES.PRIVACY_POLICY
        });

        const consent = createConsent(privacy);

        assert.equal(
            isSatisfied(terms, [terms, privacy], [consent]),
            false
        );
    });

    test('LAP-07 — Ignores future legal documents', () => {
        const current = createDocument();

        const future = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-12-01T12:00:00.000Z'),
            effectiveAt: new Date('2027-01-01T12:00:00.000Z')
        });

        const consent = createConsent(future, {
            acceptedAt: new Date('2026-12-10T12:00:00.000Z')
        });

        assert.equal(
            isSatisfied(current, [current, future], [consent]),
            false
        );
    });

    test('LAP-08 — Ignores consents registered before document effectiveness', () => {
        const document = createDocument({
            effectiveAt: new Date('2026-03-01T12:00:00.000Z')
        });

        const consent = createConsent(document);

        assert.equal(
            isSatisfied(document, [document], [consent]),
            false
        );
    });

    test('LAP-09 — Preserves valid consents after historical document archival', () => {
        const previous = createDocument({
            status: STATUS.ARCHIVED,
            archivedAt: new Date('2026-05-01T12:00:00.000Z')
        });

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const consent = createConsent(previous);

        assert.equal(
            isSatisfied(current, [previous, current], [consent]),
            true
        );
    });

    test('LAP-10 — Ignores consents registered at or after archival', () => {
        const previous = createDocument({
            status: STATUS.ARCHIVED,
            archivedAt: new Date('2026-05-01T12:00:00.000Z')
        });

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const invalidDates = [
            new Date('2026-05-01T12:00:00.000Z'),
            new Date('2026-05-02T12:00:00.000Z')
        ];

        for (const acceptedAt of invalidDates) {
            const consent = createConsent(previous, { acceptedAt });

            assert.equal(
                isSatisfied(current, [previous, current], [consent]),
                false
            );
        }
    });

    test('LAP-11 — Preserves unsatisfied historical reacceptance requirements', () => {
        const first = createDocument();

        const second = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-04-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-04-01T12:00:00.000Z'),
            requiresReacceptance: true
        });

        const current = createDocument({
            version: '3.0.0',
            publishedAt: new Date('2026-08-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-08-01T12:00:00.000Z'),
            requiresReacceptance: false
        });

        const consent = createConsent(first);

        assert.equal(
            isSatisfied(current, [first, second, current], [consent]),
            false
        );
    });

    test('LAP-12 — Satisfies historical requirements through valid later acceptance', () => {
        const first = createDocument();

        const second = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-04-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-04-01T12:00:00.000Z'),
            requiresReacceptance: true
        });

        const current = createDocument({
            version: '3.0.0',
            publishedAt: new Date('2026-08-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-08-01T12:00:00.000Z')
        });

        const secondConsent = createConsent(second, {
            acceptedAt: new Date('2026-05-01T12:00:00.000Z')
        });

        const currentConsent = createConsent(current, {
            acceptedAt: new Date('2026-09-01T12:00:00.000Z')
        });

        const documents = [first, second, current];

        assert.equal(
            isSatisfied(current, documents, [secondConsent]),
            true
        );

        assert.equal(
            isSatisfied(current, documents, [currentConsent]),
            true
        );
    });

    test('LAP-13 — Ignores historical documents outside the evaluated context', () => {
        const previous = createDocument({
            applicableContexts: [CONTEXTS.COMMUNITY]
        });

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const consent = createConsent(previous, {
            context: CONTEXTS.COMMUNITY
        });

        assert.equal(
            isSatisfied(current, [previous, current], [consent]),
            false
        );
    });

    test('LAP-14 — Ignores consents with unavailable document languages', () => {
        const document = createDocument();

        for (const language of ['fr', 'en', 'pt', '__proto__']) {
            const consent = createConsent(document, { language });

            assert.equal(
                isSatisfied(document, [document], [consent]),
                false
            );
        }
    });

    test('LAP-15 — Ignores future and invalid consent dates', () => {
        const document = createDocument();

        const invalidDates = [
            new Date('2027-01-01T12:00:00.000Z'),
            new Date(NaN),
            null,
            undefined,
            '2026-02-01'
        ];

        for (const acceptedAt of invalidDates) {
            const consent = createConsent(document, { acceptedAt });

            assert.equal(
                isSatisfied(document, [document], [consent]),
                false
            );
        }
    });

    test('LAP-16 — Ignores reacceptance publications cancelled before effectiveness', () => {
        const previous = createDocument();

        const cancelled = createDocument({
            version: '2.0.0',
            status: STATUS.ARCHIVED,
            publishedAt: new Date('2026-04-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z'),
            archivedAt: new Date('2026-05-01T12:00:00.000Z'),
            requiresReacceptance: true
        });

        const current = createDocument({
            version: '3.0.0',
            publishedAt: new Date('2026-08-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-08-01T12:00:00.000Z')
        });

        const consent = createConsent(previous);

        assert.equal(
            isSatisfied(current, [previous, cancelled, current], [consent]),
            true
        );
    });

    test('LAP-17 — Rejects invalid reference dates', () => {
        const document = createDocument();

        const invalidDates = [
            null,
            '',
            '2026-12-15',
            123,
            {},
            [],
            new Date(NaN)
        ];

        for (const referenceDate of invalidDates) {
            assert.throws(() => isSatisfied(
                document, [document], [], CONTEXTS.REGISTRATION, referenceDate
            ), TypeError);

            assert.throws(() => getPending(
                [document], [document], [], CONTEXTS.REGISTRATION, referenceDate
            ), TypeError);
        }
    });

    test('LAP-18 — Rejects invalid data containers', () => {
        const document = createDocument();

        const invalidContainers = [
            null,
            {},
            '',
            123,
            true
        ];

        for (const container of invalidContainers) {
            assert.throws(() => isSatisfied(
                document, container, []
            ), TypeError);

            assert.throws(() => isSatisfied(
                document, [], container
            ), TypeError);

            assert.throws(() => getPending(
                container, [], []
            ), TypeError);
        }
    });

    test('LAP-19 — Rejects invalid legal contexts', () => {
        const document = createDocument();

        const invalidContexts = [
            null,
            '',
            'INVALID_CONTEXT',
            'registration',
            ' REGISTRATION ',
            123,
            {},
            [],
            '__proto__',
            'constructor'
        ];

        for (const context of invalidContexts) {
            assert.throws(() => isSatisfied(
                document, [document], [], context
            ), TypeError);

            assert.throws(() => getPending(
                [document], [document], [], context
            ), TypeError);
        }
    });

    test('LAP-20 — Retrieves multiple pending legal documents', () => {
        const terms = createDocument();

        const privacy = createDocument({
            type: TYPES.PRIVACY_POLICY
        });

        const cookies = createDocument({
            type: TYPES.COOKIE_POLICY
        });

        const documents = [terms, privacy, cookies];
        const consent = createConsent(terms);

        const pending = getPending(documents, documents, [consent]);

        assert.deepEqual(pending, [privacy, cookies]);
    });

    test('LAP-21 — Returns an empty array when all obligations are satisfied', () => {
        const terms = createDocument();

        const privacy = createDocument({
            type: TYPES.PRIVACY_POLICY
        });

        const documents = [terms, privacy];

        const consents = [
            createConsent(terms),
            createConsent(privacy)
        ];

        assert.deepEqual(
            getPending(documents, documents, consents),
            []
        );

        assert.deepEqual(getPending([], [], []), []);
    });

    test('LAP-22 — Does not mutate original documents or consents', () => {
        const document = createDocument();
        const consent = createConsent(document);

        const documents = [document];
        const consents = [consent];

        const originalDocuments = structuredClone(documents);
        const originalConsents = structuredClone(consents);
        const originalReferenceDate = REFERENCE_DATE.getTime();

        getPending(documents, documents, consents);

        assert.deepEqual(documents, originalDocuments);
        assert.deepEqual(consents, originalConsents);
        assert.equal(REFERENCE_DATE.getTime(), originalReferenceDate);
    });

    test('LAP-23 — Produces deterministic results regardless of history order', () => {
        const previous = createDocument();

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z'),
            requiresReacceptance: true
        });

        const previousConsent = createConsent(previous);

        const currentConsent = createConsent(current, {
            acceptedAt: new Date('2026-07-01T12:00:00.000Z')
        });

        const historyOrders = [
            [previous, current],
            [current, previous]
        ];

        const consentOrders = [
            [previousConsent, currentConsent],
            [currentConsent, previousConsent]
        ];

        for (const documents of historyOrders) {
            for (const consents of consentOrders) {
                assert.equal(
                    isSatisfied(current, documents, consents),
                    true
                );
            }
        }
    });

    test('LAP-24 — Rejects inconsistent mandatory documents', () => {
        const invalidDocuments = [
            createDocument({
                status: STATUS.DRAFT
            }),
            createDocument({
                status: STATUS.ARCHIVED,
                archivedAt: new Date('2026-06-01T12:00:00.000Z')
            }),
            createDocument({
                effectiveAt: new Date('2027-01-01T12:00:00.000Z')
            }),
            createDocument({
                applicableContexts: [CONTEXTS.COMMUNITY]
            }),
            createDocument({
                effectiveAt: new Date(NaN)
            }),
            createDocument({
                publishedAt: new Date('2026-06-01T12:00:00.000Z')
            })
        ];

        for (const document of invalidDocuments) {
            assert.throws(() => isSatisfied(
                document, [document], []
            ), Error);
        }
    });

    test('LAP-25 — Supports translations stored as Map', () => {
        const document = createDocument({
            translations: new Map([
                ['es', {
                    title: 'Documento legal',
                    content: 'Contenido legal.'
                }],
                ['en', {
                    title: 'Legal document',
                    content: 'Legal content.'
                }]
            ])
        });

        const consent = createConsent(document, {
            language: 'en'
        });

        assert.equal(
            isSatisfied(document, [document], [consent]),
            true
        );
    });

    test('LAP-26 — Supports valid acceptance across applicable contexts', () => {
        const document = createDocument({
            applicableContexts: [
                CONTEXTS.REGISTRATION,
                CONTEXTS.ACCOUNT_ACCESS
            ]
        });

        const consent = createConsent(document);

        assert.equal(
            isSatisfied(
                document, [document], [consent], CONTEXTS.ACCOUNT_ACCESS
            ),
            true
        );
    });

    test('LAP-27 — Rejects consents recorded in unauthorized contexts', () => {
        const document = createDocument();

        const consent = createConsent(document, {
            context: CONTEXTS.COMMUNITY
        });

        assert.equal(
            isSatisfied(document, [document], [consent]),
            false
        );
    });

    test('LAP-28 — Handles exact consent date boundaries', () => {
        const document = createDocument();

        const beforeEffectiveness = createConsent(document, {
            acceptedAt: new Date(document.effectiveAt.getTime() - 1)
        });

        const exactEffectiveness = createConsent(document, {
            acceptedAt: new Date(document.effectiveAt)
        });

        const exactReferenceDate = createConsent(document, {
            acceptedAt: new Date(REFERENCE_DATE)
        });

        const afterReferenceDate = createConsent(document, {
            acceptedAt: new Date(REFERENCE_DATE.getTime() + 1)
        });

        assert.equal(
            isSatisfied(document, [document], [beforeEffectiveness]),
            false
        );

        assert.equal(
            isSatisfied(document, [document], [exactEffectiveness]),
            true
        );

        assert.equal(
            isSatisfied(document, [document], [exactReferenceDate]),
            true
        );

        assert.equal(
            isSatisfied(document, [document], [afterReferenceDate]),
            false
        );
    });

    test('LAP-29 — Rejects consents for superseded document versions', () => {
        const previous = createDocument();

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-03-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-03-01T12:00:00.000Z')
        });

        const consent = createConsent(previous, {
            acceptedAt: new Date('2026-04-01T12:00:00.000Z')
        });

        assert.equal(
            isSatisfied(current, [previous, current], [consent]),
            false
        );

        assert.deepEqual(
            getPending([current], [previous, current], [consent]),
            [current]
        );
    });

    test('LAP-30 — Handles exact document supersession boundaries', () => {
        const previous = createDocument();

        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-03-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-03-01T12:00:00.000Z')
        });

        const documents = [previous, current];

        const beforeSupersession = createConsent(previous, {
            acceptedAt: new Date(current.effectiveAt.getTime() - 1)
        });

        const exactSupersession = createConsent(previous, {
            acceptedAt: new Date(current.effectiveAt)
        });

        const currentConsent = createConsent(current, {
            acceptedAt: new Date(current.effectiveAt)
        });

        assert.equal(
            isSatisfied(current, documents, [beforeSupersession]),
            true
        );

        assert.equal(
            isSatisfied(current, documents, [exactSupersession]),
            false
        );

        assert.equal(
            isSatisfied(current, documents, [currentConsent]),
            true
        );
    });

    test('LAP-31 — Prevents historical acceptance of reactivated versions', () => {
        const previous = createDocument();

        const archived = createDocument({
            version: '2.0.0',
            status: STATUS.ARCHIVED,
            publishedAt: new Date('2026-03-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-03-01T12:00:00.000Z'),
            archivedAt: new Date('2026-04-01T12:00:00.000Z')
        });

        const current = createDocument({
            version: '3.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const consent = createConsent(previous, {
            acceptedAt: new Date('2026-05-01T12:00:00.000Z')
        });

        assert.equal(
            isSatisfied(current, [previous, archived, current], [consent]),
            false
        );
    });

    test('LAP-32 — Resolves historical effectiveness independently of context', () => {
        const previous = createDocument();

        const intermediate = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-03-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-03-01T12:00:00.000Z'),
            applicableContexts: [CONTEXTS.COMMUNITY],
            requiresAcceptance: false
        });

        const current = createDocument({
            version: '3.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const consent = createConsent(previous, {
            acceptedAt: new Date('2026-04-01T12:00:00.000Z')
        });

        assert.equal(
            isSatisfied(current, [previous, intermediate, current], [consent]),
            false
        );
    });

    test('LAP-33 — Ignores cancelled versions during historical effectiveness resolution', () => {
        const previous = createDocument();

        const cancelled = createDocument({
            version: '2.0.0',
            status: STATUS.ARCHIVED,
            publishedAt: new Date('2026-03-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-05-01T12:00:00.000Z'),
            archivedAt: new Date('2026-04-01T12:00:00.000Z')
        });

        const current = createDocument({
            version: '3.0.0',
            publishedAt: new Date('2026-08-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-08-01T12:00:00.000Z')
        });

        const consent = createConsent(previous, {
            acceptedAt: new Date('2026-06-01T12:00:00.000Z')
        });

        assert.equal(
            isSatisfied(current, [previous, cancelled, current], [consent]),
            true
        );
    });

    test('LAP-34 — Does not satisfy obligations with missing historical references', () => {
        const previous = createDocument();
        const current = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-06-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-06-01T12:00:00.000Z')
        });

        const consent = createConsent(previous);

        assert.equal(
            isSatisfied(current, [current], [consent]),
            false
        );
    });

});