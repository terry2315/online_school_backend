import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { validateUserLegalAcceptancesQuery } from '../../../../validators/legal/validateUserLegalAcceptancesQuery.js';

// Assert operational validation error
const expectInvalidQuery = (query, verifyDetails = () => {}) => {
    assert.throws(
        () => validateUserLegalAcceptancesQuery(query),
        error => {
            assert.equal(error.name, 'AppError');
            assert.equal(error.code, 'INVALID_DATA');
            assert.equal(error.statusCode, 400);
            assert.equal(error.isOperational, true);
            verifyDetails(error.details);
            return true;
        }
    );
};

// Assert pagination field error
const expectPaginationError = (field, value, min, max) => {
    expectInvalidQuery({ [field]: value }, details => {
        assert.equal(details[field].code, 'INVALID_DATA');
        assert.deepEqual(details[field].params, { min, max });
    });
};

// User legal acceptances query tests
describe('VULAQ — User legal acceptances query validation', () => {

    test('VULAQ-01 — Applies default pagination', () => {
        const expected = { pagination: { page: 1, limit: 20 } };

        assert.deepEqual(validateUserLegalAcceptancesQuery(), expected);
        assert.deepEqual(validateUserLegalAcceptancesQuery({}), expected);
    });

    test('VULAQ-02 — Accepts numeric pagination values', () => {
        assert.deepEqual(
            validateUserLegalAcceptancesQuery({ page: 3, limit: 50 }),
            { pagination: { page: 3, limit: 50 } }
        );
    });

    test('VULAQ-03 — Normalizes pagination query strings', () => {
        for (const query of [
            { page: '3', limit: '50' },
            { page: '003', limit: '050' }
        ]) {
            assert.deepEqual(
                validateUserLegalAcceptancesQuery(query),
                { pagination: { page: 3, limit: 50 } }
            );
        }
    });

    test('VULAQ-04 — Preserves defaults for omitted fields', () => {
        assert.deepEqual(
            validateUserLegalAcceptancesQuery({ page: 2 }),
            { pagination: { page: 2, limit: 20 } }
        );

        assert.deepEqual(
            validateUserLegalAcceptancesQuery({ limit: 10 }),
            { pagination: { page: 1, limit: 10 } }
        );
    });

    test('VULAQ-05 — Accepts exact pagination boundaries', () => {
        assert.deepEqual(
            validateUserLegalAcceptancesQuery({ page: 1, limit: 1 }),
            { pagination: { page: 1, limit: 1 } }
        );

        assert.deepEqual(
            validateUserLegalAcceptancesQuery({ page: 10000, limit: 100 }),
            { pagination: { page: 10000, limit: 100 } }
        );
    });

    test('VULAQ-06 — Rejects invalid query containers', () => {
        const invalidQueries = [
            null, '', 'page=1', 123, true, false, [],
            new Date(), new Map(), new Set(),
            Object.create({ page: 2 })
        ];

        for (const query of invalidQueries) {
            expectInvalidQuery(query);
        }
    });

    test('VULAQ-07 — Rejects page values outside allowed limits', () => {
        for (const value of [0, -1, 10001, '0', '-1', '10001']) {
            expectPaginationError('page', value, 1, 10000);
        }
    });

    test('VULAQ-08 — Rejects limit values outside allowed limits', () => {
        for (const value of [0, -1, 101, '0', '-1', '101']) {
            expectPaginationError('limit', value, 1, 100);
        }
    });

    test('VULAQ-09 — Rejects malformed and unsafe integers', () => {
        const invalidValues = [
            null, undefined, true, false, NaN, Infinity,
            -Infinity, 1.5, Number.MAX_SAFE_INTEGER + 1,
            '', ' ', ' 2', '2 ', '+2', '2.0', '1e2',
            '0x10', '9007199254740992'
        ];

        for (const value of invalidValues) {
            expectPaginationError('page', value, 1, 10000);
            expectPaginationError('limit', value, 1, 100);
        }
    });

    test('VULAQ-10 — Rejects unauthorized query fields', () => {
        const unauthorizedFields = [
            'user', 'userId', 'document', 'documentId',
            'context', 'language', 'status', 'type',
            'acceptedAt', 'sort', 'skip', 'populate'
        ];

        for (const field of unauthorizedFields) {
            expectInvalidQuery({ [field]: 'unauthorized' }, details => {
                assert.deepEqual(details.unknownFields.params.fields, [field]);
            });
        }
    });

    test('VULAQ-11 — Rejects operators and repeated query parameters', () => {
        const invalidQueries = [
            { $where: 'true' },
            { $or: [] },
            { $ne: null },
            { 'page.$gt': 0 },
            { page: { $gt: 0 } },
            { limit: { $ne: null } },
            { page: ['1', '2'] },
            { limit: ['10', '20'] }
        ];

        for (const query of invalidQueries) {
            expectInvalidQuery(query);
        }
    });

    test('VULAQ-12 — Handles null-prototype and prototype-related properties safely', () => {
        const query = Object.assign(Object.create(null), {
            page: '2',
            limit: '10'
        });

        assert.deepEqual(
            validateUserLegalAcceptancesQuery(query),
            { pagination: { page: 2, limit: 10 } }
        );

        for (const invalidQuery of [
            JSON.parse('{"__proto__":{"page":2}}'),
            { constructor: 'invalid' },
            { prototype: 'invalid' }
        ]) {
            expectInvalidQuery(invalidQuery);
        }
    });

    test('VULAQ-13 — Accumulates multiple validation errors', () => {
        expectInvalidQuery({
            page: 0,
            limit: 101,
            userId: 'unauthorized'
        }, details => {
            assert.equal(details.page.code, 'INVALID_DATA');
            assert.equal(details.limit.code, 'INVALID_DATA');
            assert.equal(details.unknownFields.code, 'INVALID_DATA');
            assert.deepEqual(details.unknownFields.params.fields, ['userId']);
            assert.deepEqual(details.page.params, { min: 1, max: 10000 });
            assert.deepEqual(details.limit.params, { min: 1, max: 100 });
        });
    });

    test('VULAQ-14 — Does not mutate inputs or share pagination results', () => {
        const query = Object.freeze({ page: '2', limit: '10' });

        const first = validateUserLegalAcceptancesQuery(query);
        const second = validateUserLegalAcceptancesQuery(query);

        assert.deepEqual(query, { page: '2', limit: '10' });
        assert.deepEqual(first, second);
        assert.notStrictEqual(first, second);
        assert.notStrictEqual(first.pagination, second.pagination);

        first.pagination.page = 99;

        assert.equal(second.pagination.page, 2);
        assert.equal(query.page, '2');
    });
});