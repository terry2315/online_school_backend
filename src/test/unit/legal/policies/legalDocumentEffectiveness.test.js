import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';
import { hasEnteredIntoEffect, selectLatestEffectiveDocuments, selectEffectiveLegalDocuments } from '../../../../services/legal/common/legalDocumentEffectiveness.utils.js';

// Test configuration
const TYPES = LEGAL_DOCUMENT_TYPES;
const STATUS = LEGAL_DOCUMENT_STATUS;
const REFERENCE_DATE = new Date('2026-12-15T12:00:00.000Z');

let documentSequence = 0;

// Test data factory
const createDocument = (overrides = {}) => ({
    _id: (++documentSequence).toString(16).padStart(24, '0'),
    type: TYPES.TERMS_AND_CONDITIONS,
    version: '1.0.0',
    status: STATUS.PUBLISHED,
    publishedAt: new Date('2026-11-01T12:00:00.000Z'),
    effectiveAt: new Date('2026-11-01T12:00:00.000Z'),
    requiresAcceptance: true,
    requiresReacceptance: false,
    applicableContexts: [LEGAL_CONTEXTS.REGISTRATION],
    translations: {
        es: {
            title: 'Documento legal de testing',
            content: 'Contenido exclusivo para pruebas unitarias.'
        }
    },
    defaultLanguage: 'es',
    ...overrides
});

// Normalize selection for order-independent comparison
const normalizeSelection = (documents) => documents
    .map(document => ({ id: document._id, type: document.type }))
    .sort((first, second) => first.type.localeCompare(second.type));

// Unit tests
describe('LDE — Legal document effectiveness', () => {

    test('LDE-01 — Excludes draft documents', () => {
        const draft = createDocument({
            status: STATUS.DRAFT,
            publishedAt: undefined,
            effectiveAt: undefined
        });

        assert.equal(hasEnteredIntoEffect(draft, REFERENCE_DATE), false);
        assert.deepEqual(selectLatestEffectiveDocuments([draft], REFERENCE_DATE), []);
        assert.deepEqual(selectEffectiveLegalDocuments([draft], REFERENCE_DATE), []);
    });

    test('LDE-02 — Excludes future effective documents', () => {
        const current = createDocument();
        const future = createDocument({
            version: '2.0.0',
            effectiveAt: new Date('2027-01-01T12:00:00.000Z')
        });

        assert.equal(hasEnteredIntoEffect(future, REFERENCE_DATE), false);
        assert.deepEqual(selectEffectiveLegalDocuments([current, future], REFERENCE_DATE), [current]);
        assert.deepEqual(selectEffectiveLegalDocuments([future], REFERENCE_DATE), []);
    });

    test('LDE-03 — Includes immediately effective publications', () => {
        const document = createDocument({
            publishedAt: new Date(REFERENCE_DATE),
            effectiveAt: new Date(REFERENCE_DATE)
        });

        assert.equal(hasEnteredIntoEffect(document, REFERENCE_DATE), true);
        assert.deepEqual(selectEffectiveLegalDocuments([document], REFERENCE_DATE), [document]);
    });

    test('LDE-04 — Selects one effective version per document type', () => {
        const oldTerms = createDocument();

        const currentTerms = createDocument({
            version: '2.0.0',
            effectiveAt: new Date('2026-12-01T12:00:00.000Z')
        });

        const privacy = createDocument({
            type: TYPES.PRIVACY_POLICY,
            requiresAcceptance: false
        });

        const cookies = createDocument({
            type: TYPES.COOKIE_POLICY,
            requiresAcceptance: false
        });

        const selected = selectEffectiveLegalDocuments(
            [oldTerms, currentTerms, privacy, cookies], REFERENCE_DATE
        );

        assert.equal(selected.length, 3);
        assert.equal(new Set(selected.map(document => document.type)).size, 3);
        assert.ok(selected.includes(currentTerms));
        assert.ok(selected.includes(privacy));
        assert.ok(selected.includes(cookies));
        assert.ok(!selected.includes(oldTerms));
    });

    test('LDE-05 — Prioritizes effective date over version number', () => {
        const higherVersion = createDocument({
            version: '9.0.0',
            effectiveAt: new Date('2026-11-15T12:00:00.000Z')
        });

        const laterEffectiveVersion = createDocument({
            version: '2.0.0',
            effectiveAt: new Date('2026-12-01T12:00:00.000Z')
        });

        assert.deepEqual(
            selectEffectiveLegalDocuments([higherVersion, laterEffectiveVersion], REFERENCE_DATE),
            [laterEffectiveVersion]
        );
    });

    test('LDE-06 — Resolves effective date ties using publication date', () => {
        const first = createDocument({
            version: '1.0.0',
            publishedAt: new Date('2026-11-01T12:00:00.000Z'),
            effectiveAt: new Date('2026-12-01T12:00:00.000Z')
        });

        const second = createDocument({
            version: '2.0.0',
            publishedAt: new Date('2026-11-15T12:00:00.000Z'),
            effectiveAt: new Date('2026-12-01T12:00:00.000Z')
        });

        assert.deepEqual(selectEffectiveLegalDocuments([first, second], REFERENCE_DATE), [second]);
        assert.deepEqual(selectEffectiveLegalDocuments([second, first], REFERENCE_DATE), [second]);
    });

    test('LDE-07 — Resolves date ties using document identifier', () => {
        const first = createDocument({
            _id: '000000000000000000000001',
            version: '1.0.0'
        });

        const second = createDocument({
            _id: '000000000000000000000002',
            version: '2.0.0'
        });

        assert.deepEqual(selectEffectiveLegalDocuments([first, second], REFERENCE_DATE), [second]);
        assert.deepEqual(selectEffectiveLegalDocuments([second, first], REFERENCE_DATE), [second]);
    });

    test('LDE-08 — Prevents reactivation of superseded versions', () => {
        const previous = createDocument();

        const archived = createDocument({
            version: '2.0.0',
            status: STATUS.ARCHIVED,
            effectiveAt: new Date('2026-12-01T12:00:00.000Z'),
            archivedAt: new Date('2026-12-10T12:00:00.000Z')
        });

        assert.equal(hasEnteredIntoEffect(archived, REFERENCE_DATE), true);

        assert.deepEqual(
            selectLatestEffectiveDocuments([previous, archived], REFERENCE_DATE),
            [archived]
        );

        assert.deepEqual(selectEffectiveLegalDocuments([previous, archived], REFERENCE_DATE), []);
    });

    test('LDE-09 — Ignores publications cancelled before effectiveness', () => {
        const current = createDocument();

        const cancelled = createDocument({
            version: '2.0.0',
            status: STATUS.ARCHIVED,
            effectiveAt: new Date('2026-12-10T12:00:00.000Z'),
            archivedAt: new Date('2026-12-05T12:00:00.000Z')
        });

        const cancelledAtBoundary = createDocument({
            version: '3.0.0',
            status: STATUS.ARCHIVED,
            effectiveAt: new Date('2026-12-12T12:00:00.000Z'),
            archivedAt: new Date('2026-12-12T12:00:00.000Z')
        });

        assert.equal(hasEnteredIntoEffect(cancelled, REFERENCE_DATE), false);
        assert.equal(hasEnteredIntoEffect(cancelledAtBoundary, REFERENCE_DATE), false);

        assert.deepEqual(
            selectEffectiveLegalDocuments([current, cancelled, cancelledAtBoundary], REFERENCE_DATE),
            [current]
        );
    });

    test('LDE-10 — Preserves effectiveness when historical versions are archived', () => {
        const historical = createDocument({
            status: STATUS.ARCHIVED,
            archivedAt: new Date('2026-12-10T12:00:00.000Z')
        });

        const current = createDocument({
            version: '2.0.0',
            effectiveAt: new Date('2026-12-01T12:00:00.000Z')
        });

        assert.deepEqual(
            selectEffectiveLegalDocuments([historical, current], REFERENCE_DATE),
            [current]
        );
    });

    test('LDE-11 — Handles exact effectiveness boundaries', () => {
        const document = createDocument({
            effectiveAt: new Date(REFERENCE_DATE)
        });

        const before = new Date(REFERENCE_DATE.getTime() - 1);
        const after = new Date(REFERENCE_DATE.getTime() + 1);

        assert.equal(hasEnteredIntoEffect(document, before), false);
        assert.equal(hasEnteredIntoEffect(document, REFERENCE_DATE), true);
        assert.equal(hasEnteredIntoEffect(document, after), true);

        const archived = createDocument({
            status: STATUS.ARCHIVED,
            effectiveAt: new Date(REFERENCE_DATE.getTime() - 1),
            archivedAt: new Date(REFERENCE_DATE)
        });

        assert.equal(hasEnteredIntoEffect(archived, REFERENCE_DATE), true);
        assert.deepEqual(selectEffectiveLegalDocuments([archived], REFERENCE_DATE), []);
    });

    test('LDE-12 — Preserves informational legal documents', () => {
        const privacy = createDocument({
            type: TYPES.PRIVACY_POLICY,
            requiresAcceptance: false,
            requiresReacceptance: false
        });

        const selected = selectEffectiveLegalDocuments([privacy], REFERENCE_DATE);

        assert.deepEqual(selected, [privacy]);
        assert.equal(selected[0].requiresAcceptance, false);
    });

    test('LDE-13 — Rejects invalid reference dates', () => {
        const invalidDates = [null, '', '2026-12-15', 123, {}, [], new Date(NaN)];

        for (const referenceDate of invalidDates) {
            assert.throws(
                () => selectLatestEffectiveDocuments([], referenceDate),
                { name: 'TypeError', message: 'La fecha de referencia no es válida.' }
            );

            assert.throws(
                () => selectEffectiveLegalDocuments([], referenceDate),
                { name: 'TypeError', message: 'La fecha de referencia no es válida.' }
            );
        }
    });

    test('LDE-14 — Rejects invalid document containers', () => {
        const invalidContainers = [undefined, null, '', 123, true, {}, new Map(), new Set()];

        for (const documents of invalidContainers) {
            assert.throws(
                () => selectLatestEffectiveDocuments(documents, REFERENCE_DATE),
                { name: 'TypeError', message: 'Los documentos legales deben proporcionarse en un array.' }
            );
        }
    });

    test('LDE-15 — Does not mutate original documents or reference date', () => {
        const documents = [
            createDocument(),
            createDocument({
                version: '2.0.0',
                effectiveAt: new Date('2026-12-01T12:00:00.000Z')
            })
        ];

        const snapshot = structuredClone(documents);
        const referenceDate = new Date(REFERENCE_DATE);
        const originalTimestamp = referenceDate.getTime();

        selectLatestEffectiveDocuments(documents, referenceDate);
        selectEffectiveLegalDocuments(documents, referenceDate);

        assert.deepEqual(documents, snapshot);
        assert.equal(referenceDate.getTime(), originalTimestamp);
    });

    test('LDE-16 — Selects the same versions regardless of input order', () => {
        const oldTerms = createDocument();

        const currentTerms = createDocument({
            version: '2.0.0',
            effectiveAt: new Date('2026-12-01T12:00:00.000Z')
        });

        const privacy = createDocument({
            type: TYPES.PRIVACY_POLICY,
            requiresAcceptance: false
        });

        const futureTerms = createDocument({
            version: '3.0.0',
            effectiveAt: new Date('2027-01-01T12:00:00.000Z')
        });

        const permutations = [
            [oldTerms, currentTerms, privacy, futureTerms],
            [futureTerms, privacy, currentTerms, oldTerms],
            [privacy, oldTerms, futureTerms, currentTerms],
            [currentTerms, futureTerms, oldTerms, privacy]
        ];

        const expected = normalizeSelection([currentTerms, privacy]);

        for (const documents of permutations) {
            assert.deepEqual(
                normalizeSelection(selectEffectiveLegalDocuments(documents, REFERENCE_DATE)),
                expected
            );
        }
    });

    test('LDE-17 — Returns empty results for empty document collections', () => {
        assert.deepEqual(selectLatestEffectiveDocuments([], REFERENCE_DATE), []);
        assert.deepEqual(selectEffectiveLegalDocuments([], REFERENCE_DATE), []);
    });

    test('LDE-18 — Detects inconsistent legal document dates', () => {
        const invalidDocuments = [
            createDocument({ publishedAt: undefined }),
            createDocument({ publishedAt: new Date(NaN) }),
            createDocument({ effectiveAt: undefined }),
            createDocument({ effectiveAt: '2026-12-01' }),
            createDocument({ effectiveAt: new Date(NaN) }),
            createDocument({
                effectiveAt: new Date('2026-10-01T12:00:00.000Z')
            }),
            createDocument({
                status: STATUS.ARCHIVED,
                archivedAt: undefined
            }),
            createDocument({
                status: STATUS.ARCHIVED,
                archivedAt: new Date(NaN)
            }),
            createDocument({
                status: STATUS.ARCHIVED,
                archivedAt: new Date('2026-10-01T12:00:00.000Z')
            })
        ];

        for (const document of invalidDocuments) {
            assert.throws(
                () => hasEnteredIntoEffect(document, REFERENCE_DATE),
                /fecha|vigencia/i
            );

            assert.throws(
                () => selectEffectiveLegalDocuments([document], REFERENCE_DATE),
                /fecha|vigencia/i
            );
        }
    });
});