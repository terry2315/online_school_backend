import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { REQUIRED_LEGAL_DOCUMENTS } from '../../../../constants/legal/requiredLegalDocuments.constants.js';
import { LEGAL_DOCUMENT_TYPES } from '../../../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

// Test configuration
const TYPES = LEGAL_DOCUMENT_TYPES;
const CONTEXTS = LEGAL_CONTEXTS;
const POLICY = REQUIRED_LEGAL_DOCUMENTS;

// Unit tests
describe('RLDC — Required legal document configuration', () => {

    test('RLDC-01 — Policy object is frozen', () => {
        assert.equal(Object.isFrozen(POLICY), true);
    });

    test('RLDC-02 — Contains every configured legal context', () => {
        const expectedContexts = Object.values(CONTEXTS).sort();
        const configuredContexts = Object.keys(POLICY).sort();

        assert.deepEqual(configuredContexts, expectedContexts);
    });

    test('RLDC-03 — Every context contains an array', () => {
        for (const context of Object.values(CONTEXTS)) {
            assert.ok(Array.isArray(POLICY[context]));
        }
    });

    test('RLDC-04 — Every context array is frozen', () => {
        for (const context of Object.values(CONTEXTS)) {
            assert.equal(Object.isFrozen(POLICY[context]), true);
        }
    });

    test('RLDC-05 — Contains only valid legal document types', () => {
        const validTypes = new Set(Object.values(TYPES));

        for (const requiredTypes of Object.values(POLICY)) {
            for (const type of requiredTypes) {
                assert.equal(validTypes.has(type), true);
            }
        }
    });

    test('RLDC-06 — Contains no duplicated document types', () => {
        for (const requiredTypes of Object.values(POLICY)) {
            assert.equal(new Set(requiredTypes).size, requiredTypes.length);
        }
    });

    test('RLDC-07 — Registration requires terms and conditions', () => {
        assert.deepEqual(
            POLICY[CONTEXTS.REGISTRATION],
            [TYPES.TERMS_AND_CONDITIONS]
        );
    });

    test('RLDC-08 — Remaining contexts have no mandatory availability requirements', () => {
        const remainingContexts = Object.values(CONTEXTS)
            .filter(context => context !== CONTEXTS.REGISTRATION);

        for (const context of remainingContexts) {
            assert.deepEqual(POLICY[context], []);
        }
    });
});