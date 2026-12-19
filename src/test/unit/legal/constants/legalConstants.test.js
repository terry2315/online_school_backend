import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

// ========================================
// EXPECTED CONSTANTS
// ========================================

const EXPECTED_DOCUMENT_TYPES = [
    'TERMS_AND_CONDITIONS',
    'PRIVACY_POLICY',
    'COOKIE_POLICY',
    'COURSE_PURCHASE_TERMS',
    'SUBSCRIPTION_TERMS',
    'REFUND_POLICY',
    'COMMUNITY_GUIDELINES',
    'CONTENT_USAGE_TERMS',
    'LIVE_CLASS_TERMS',
    'INSTRUCTOR_AGREEMENT'
];

const EXPECTED_DOCUMENT_STATUS = [
    'DRAFT',
    'PUBLISHED',
    'ARCHIVED'
];

const EXPECTED_LEGAL_CONTEXTS = [
    'REGISTRATION',
    'ACCOUNT_ACCESS',
    'COURSE_PURCHASE',
    'SUBSCRIPTION',
    'COMMUNITY',
    'LIVE_CLASS',
    'CONTENT_DOWNLOAD',
    'INSTRUCTOR_REGISTRATION'
];

// ========================================
// TEST HELPERS
// ========================================

const expectUniqueValues = (constants) => {
    const values = Object.values(constants);

    assert.equal(
        new Set(values).size,
        values.length
    );
};

const expectMatchingKeysAndValues = (constants) => {
    for (const [key, value] of Object.entries(constants)) {
        assert.equal(key, value);
    }
};

// ========================================
// GROUP A — LEGAL DOCUMENT TYPES
// ========================================

describe('LGC-A — Legal document types', () => {

    test('LGC-A01 — Constants object is frozen', () => {
        assert.equal(
            Object.isFrozen(LEGAL_DOCUMENT_TYPES),
            true
        );
    });

    test('LGC-A02 — Contains expected number of document types', () => {
        assert.equal(
            Object.keys(LEGAL_DOCUMENT_TYPES).length,
            EXPECTED_DOCUMENT_TYPES.length
        );
    });

    test('LGC-A03 — Contains no duplicated values', () => {
        expectUniqueValues(LEGAL_DOCUMENT_TYPES);
    });

    test('LGC-A04 — Keys match values', () => {
        expectMatchingKeysAndValues(LEGAL_DOCUMENT_TYPES);
    });

    EXPECTED_DOCUMENT_TYPES.forEach((type, index) => {
        const id = String(index + 5).padStart(2, '0');

        test(`LGC-A${id} — Contains ${type}`, () => {
            assert.equal(
                LEGAL_DOCUMENT_TYPES[type],
                type
            );
        });
    });

});

// ========================================
// GROUP B — LEGAL DOCUMENT STATUS
// ========================================

describe('LGC-B — Legal document status', () => {

    test('LGC-B01 — Constants object is frozen', () => {
        assert.equal(
            Object.isFrozen(LEGAL_DOCUMENT_STATUS),
            true
        );
    });

    test('LGC-B02 — Contains expected number of statuses', () => {
        assert.equal(
            Object.keys(LEGAL_DOCUMENT_STATUS).length,
            EXPECTED_DOCUMENT_STATUS.length
        );
    });

    test('LGC-B03 — Contains no duplicated values', () => {
        expectUniqueValues(LEGAL_DOCUMENT_STATUS);
    });

    test('LGC-B04 — Keys match values', () => {
        expectMatchingKeysAndValues(LEGAL_DOCUMENT_STATUS);
    });

    EXPECTED_DOCUMENT_STATUS.forEach((status, index) => {
        const id = String(index + 5).padStart(2, '0');

        test(`LGC-B${id} — Contains ${status}`, () => {
            assert.equal(
                LEGAL_DOCUMENT_STATUS[status],
                status
            );
        });
    });

});

// ========================================
// GROUP C — LEGAL CONTEXTS
// ========================================

describe('LGC-C — Legal contexts', () => {

    test('LGC-C01 — Constants object is frozen', () => {
        assert.equal(
            Object.isFrozen(LEGAL_CONTEXTS),
            true
        );
    });

    test('LGC-C02 — Contains expected number of contexts', () => {
        assert.equal(
            Object.keys(LEGAL_CONTEXTS).length,
            EXPECTED_LEGAL_CONTEXTS.length
        );
    });

    test('LGC-C03 — Contains no duplicated values', () => {
        expectUniqueValues(LEGAL_CONTEXTS);
    });

    test('LGC-C04 — Keys match values', () => {
        expectMatchingKeysAndValues(LEGAL_CONTEXTS);
    });

    EXPECTED_LEGAL_CONTEXTS.forEach((context, index) => {
        const id = String(index + 5).padStart(2, '0');

        test(`LGC-C${id} — Contains ${context}`, () => {
            assert.equal(
                LEGAL_CONTEXTS[context],
                context
            );
        });
    });

});