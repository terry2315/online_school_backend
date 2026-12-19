import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import UserConsent from '../../../../models/legal/userConsent.model.js';
import { LEGAL_CONTEXTS } from '../../../../constants/legal/legalContexts.constants.js';

// ========================================
// TEST HELPERS
// ========================================

const createBaseData = () => ({
    user: new mongoose.Types.ObjectId(),
    document: new mongoose.Types.ObjectId(),
    context: LEGAL_CONTEXTS.REGISTRATION,
    language: 'es'
});

const createConsent = (overrides = {}) => {
    return new UserConsent({
        ...createBaseData(),
        ...overrides
    });
};

const expectValid = async (consent) => {
    await assert.doesNotReject(
        () => consent.validate()
    );
};

const expectInvalid = async (consent, field) => {
    await assert.rejects(
        () => consent.validate(),
        (error) => {
            assert.equal(error.name, 'ValidationError');

            if (field) {
                assert.ok(
                    error.errors[field],
                    `Expected validation error in field: ${field}`
                );
            }

            return true;
        }
    );
};

// ========================================
// GROUP A — REFERENCES AND IDENTIFIERS
// ========================================

describe('LGCN-A — References and identifiers', () => {

    test('LGCN-A01 — Accepts valid consent', async () => {
        await expectValid(createConsent());
    });

    test('LGCN-A02 — Rejects missing user', async () => {
        await expectInvalid(
            createConsent({ user: undefined }),
            'user'
        );
    });

    test('LGCN-A03 — Rejects invalid user identifier', async () => {
        await expectInvalid(
            createConsent({ user: 'invalid-id' }),
            'user'
        );
    });

    test('LGCN-A04 — Rejects null user', async () => {
        await expectInvalid(
            createConsent({ user: null }),
            'user'
        );
    });

    test('LGCN-A05 — Rejects missing document', async () => {
        await expectInvalid(
            createConsent({ document: undefined }),
            'document'
        );
    });

    test('LGCN-A06 — Rejects invalid document identifier', async () => {
        await expectInvalid(
            createConsent({ document: 'invalid-id' }),
            'document'
        );
    });

    test('LGCN-A07 — Rejects null document', async () => {
        await expectInvalid(
            createConsent({ document: null }),
            'document'
        );
    });

    test('LGCN-A08 — Accepts valid ObjectId strings', async () => {
        const consent = createConsent({
            user: new mongoose.Types.ObjectId().toString(),
            document: new mongoose.Types.ObjectId().toString()
        });

        await expectValid(consent);

        assert.ok(consent.user instanceof mongoose.Types.ObjectId);
        assert.ok(consent.document instanceof mongoose.Types.ObjectId);
    });

});

// ========================================
// GROUP B — LEGAL CONTEXTS
// ========================================

describe('LGCN-B — Legal contexts', () => {

    test('LGCN-B01 — Accepts registration context', async () => {
        await expectValid(
            createConsent({
                context: LEGAL_CONTEXTS.REGISTRATION
            })
        );
    });

    test('LGCN-B02 — Accepts subscription context', async () => {
        await expectValid(
            createConsent({
                context: LEGAL_CONTEXTS.SUBSCRIPTION
            })
        );
    });

    test('LGCN-B03 — Rejects unknown context', async () => {
        await expectInvalid(
            createConsent({ context: 'UNKNOWN' }),
            'context'
        );
    });

    test('LGCN-B04 — Rejects missing context', async () => {
        await expectInvalid(
            createConsent({ context: undefined }),
            'context'
        );
    });

    test('LGCN-B05 — Rejects null context', async () => {
        await expectInvalid(
            createConsent({ context: null }),
            'context'
        );
    });

    test('LGCN-B06 — Accepts every configured legal context', async () => {
        for (const context of Object.values(LEGAL_CONTEXTS)) {
            await expectValid(
                createConsent({ context })
            );
        }
    });

});

// ========================================
// GROUP C — LANGUAGES
// ========================================

describe('LGCN-C — Languages', () => {

    test('LGCN-C01 — Accepts Spanish', async () => {
        await expectValid(
            createConsent({ language: 'es' })
        );
    });

    test('LGCN-C02 — Accepts English', async () => {
        await expectValid(
            createConsent({ language: 'en' })
        );
    });

    test('LGCN-C03 — Accepts Portuguese', async () => {
        await expectValid(
            createConsent({ language: 'pt' })
        );
    });

    test('LGCN-C04 — Accepts regional language', async () => {
        await expectValid(
            createConsent({ language: 'pt-br' })
        );
    });

    test('LGCN-C05 — Rejects missing language', async () => {
        await expectInvalid(
            createConsent({ language: undefined }),
            'language'
        );
    });

    test('LGCN-C06 — Rejects null language', async () => {
        await expectInvalid(
            createConsent({ language: null }),
            'language'
        );
    });

    test('LGCN-C07 — Rejects empty language', async () => {
        await expectInvalid(
            createConsent({ language: '' }),
            'language'
        );
    });

    test('LGCN-C08 — Rejects numeric language', async () => {
        await expectInvalid(
            createConsent({ language: '123' }),
            'language'
        );
    });

    test('LGCN-C09 — Rejects invalid language format', async () => {
        await expectInvalid(
            createConsent({ language: 'english' }),
            'language'
        );
    });

    test('LGCN-C10 — Normalizes language', async () => {
        const consent = createConsent({
            language: ' EN '
        });

        assert.equal(consent.language, 'en');
        await expectValid(consent);
    });

});

// ========================================
// GROUP D — ACCEPTANCE DATE
// ========================================

describe('LGCN-D — Acceptance date', () => {

    test('LGCN-D01 — Generates acceptance date automatically', () => {
        const consent = createConsent();

        assert.ok(consent.acceptedAt instanceof Date);
        assert.equal(
            Number.isNaN(consent.acceptedAt.getTime()),
            false
        );
    });

    test('LGCN-D02 — Generates date within creation interval', () => {
        const before = Date.now();
        const consent = createConsent();
        const after = Date.now();

        const acceptedAt = consent.acceptedAt.getTime();

        assert.ok(acceptedAt >= before);
        assert.ok(acceptedAt <= after);
    });

    test('LGCN-D03 — Accepts valid date', async () => {
        await expectValid(
            createConsent({
                acceptedAt: new Date()
            })
        );
    });

    test('LGCN-D04 — Rejects invalid date', async () => {
        await expectInvalid(
            createConsent({
                acceptedAt: 'invalid-date'
            }),
            'acceptedAt'
        );
    });

    test('LGCN-D05 — Rejects null date', async () => {
        await expectInvalid(
            createConsent({
                acceptedAt: null
            }),
            'acceptedAt'
        );
    });

    test('LGCN-D06 — Applies default when date is undefined', async () => {
        const consent = createConsent({
            acceptedAt: undefined
        });

        assert.ok(consent.acceptedAt instanceof Date);
        await expectValid(consent);
    });

    test('LGCN-D07 — Casts valid ISO string into Date', async () => {
        const date = '2026-12-15T12:00:00.000Z';

        const consent = createConsent({
            acceptedAt: date
        });

        assert.ok(consent.acceptedAt instanceof Date);
        assert.equal(consent.acceptedAt.toISOString(), date);

        await expectValid(consent);
    });

});

// ========================================
// GROUP E — IMMUTABILITY CONFIGURATION
// ========================================

describe('LGCN-E — Immutability configuration', () => {

    test('LGCN-E01 — User reference is immutable', () => {
        assert.equal(
            UserConsent.schema.path('user').options.immutable,
            true
        );
    });

    test('LGCN-E02 — Document reference is immutable', () => {
        assert.equal(
            UserConsent.schema.path('document').options.immutable,
            true
        );
    });

    test('LGCN-E03 — Acceptance date is immutable', () => {
        assert.equal(
            UserConsent.schema.path('acceptedAt').options.immutable,
            true
        );
    });

    test('LGCN-E04 — Context is immutable', () => {
        assert.equal(
            UserConsent.schema.path('context').options.immutable,
            true
        );
    });

    test('LGCN-E05 — Language is immutable', () => {
        assert.equal(
            UserConsent.schema.path('language').options.immutable,
            true
        );
    });

});

// ========================================
// GROUP F — INDEX DECLARATIONS
// ========================================

describe('LGCN-F — Index declarations', () => {

    test('LGCN-F01 — Declares three indexes', () => {
        assert.equal(
            UserConsent.schema.indexes().length,
            3
        );
    });

    test('LGCN-F02 — Declares unique user-document index', () => {
        const indexes = UserConsent.schema.indexes();

        assert.ok(
            indexes.some(([fields, options]) =>
                fields.user === 1 &&
                fields.document === 1 &&
                Object.keys(fields).length === 2 &&
                options.unique === true
            )
        );
    });

    test('LGCN-F03 — Declares user history index', () => {
        const indexes = UserConsent.schema.indexes();

        assert.ok(
            indexes.some(([fields]) =>
                fields.user === 1 &&
                fields.acceptedAt === -1 &&
                Object.keys(fields).length === 2
            )
        );
    });

    test('LGCN-F04 — Declares document acceptance index', () => {
        const indexes = UserConsent.schema.indexes();

        assert.ok(
            indexes.some(([fields]) =>
                fields.document === 1 &&
                fields.acceptedAt === -1 &&
                Object.keys(fields).length === 2
            )
        );
    });

});

// ========================================
// GROUP G — SCHEMA CONFIGURATION
// ========================================

describe('LGCN-G — Schema configuration', () => {

    test('LGCN-G01 — Uses correct model name', () => {
        assert.equal(
            UserConsent.modelName,
            'UserConsent'
        );
    });

    test('LGCN-G02 — Uses correct collection name', () => {
        assert.equal(
            UserConsent.collection.name,
            'user_consents'
        );
    });

    test('LGCN-G03 — References correct User model', () => {
        assert.equal(
            UserConsent.schema.path('user').options.ref,
            'User'
        );
    });

    test('LGCN-G04 — References correct LegalDocument model', () => {
        assert.equal(
            UserConsent.schema.path('document').options.ref,
            'LegalDocument'
        );
    });

    test('LGCN-G05 — Disables timestamps and version key', () => {
        assert.equal(
            UserConsent.schema.options.timestamps,
            false
        );

        assert.equal(
            UserConsent.schema.options.versionKey,
            false
        );
    });

});