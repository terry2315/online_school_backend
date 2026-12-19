import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
    connectTestDatabase,
    assertTestDatabase,
    getTestDatabaseInfo,
    disconnectTestDatabase
} from '../../helpers/testDatabase.js';

// ========================================
// DATABASE CONNECTION INTEGRATION TESTS
// ========================================

test('MongoDB testing connection', async (t) => {
    try {
        const connection = await connectTestDatabase();
        const info = getTestDatabaseInfo();

        await t.test('TDB-007 — MongoDB connection established', () => {
            assert.equal(connection.readyState, 1);
        });

        await t.test('TDB-008 — Correct testing database', () => {
            assert.equal(
                connection.name,
                'online_school_test'
            );
        });

        await t.test('TDB-013 — Database security assertion', () => {
            assert.equal(assertTestDatabase(), true);
        });

        await t.test('TDB-014 — Connection information is valid', () => {
            assert.equal(info.connected, true);
            assert.equal(info.database, 'online_school_test');
            assert.equal(info.readyState, 1);
        });

    } finally {
        await disconnectTestDatabase();
    }

    await t.test('TDB-012 — Connection closed correctly', () => {
        assert.equal(mongoose.connection.readyState, 0);
    });
});