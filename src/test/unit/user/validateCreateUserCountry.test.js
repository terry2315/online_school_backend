import assert from 'node:assert/strict';

import { validateCreateUser } from '../../../validators/user/validateCreateUser.js';

const validUser = {
    first_name: 'Alejandro',
    last_name: 'Martínez',
    email: 'alejandro.test@example.com',
    birthDate: '1994-05-18',
    password: 'Alejandro123!'
};

const testCases = [
    { country: 'US', valid: true, expected: 'US' },
    { country: 'VE', valid: true, expected: 'VE' },
    { country: 've', valid: true, expected: 'VE' },
    { country: ' us ', valid: true, expected: 'US' },
    { country: 'IL', valid: true, expected: 'IL' },
    { country: 'PR', valid: true, expected: 'PR' },

    { country: '', valid: true, expected: undefined },
    { country: '   ', valid: true, expected: undefined },
    { country: undefined, valid: true, expected: undefined },

    { country: 'ZZ', valid: false },
    { country: 'USA', valid: false },
    { country: null, valid: false },
    { country: 123, valid: false },
    { country: {}, valid: false },
    { country: [], valid: false }
];

let passed = 0;

for (const { country, valid, expected } of testCases) {

    const data = {
        ...validUser,
        country
    };

    try {

        const result = validateCreateUser(data);

        assert.equal(
            valid,
            true,
            `Se aceptó un país inválido: ${String(country)}`
        );

        assert.equal(result.country, expected);

        if (expected === undefined) {
            assert.equal(
                Object.hasOwn(result, 'country'),
                false
            );
        }

    } catch (error) {

        if (error.name !== 'AppError') {
            throw error;
        }

        assert.equal(
            valid,
            false,
            `Se rechazó un país válido: ${String(country)}`
        );

        assert.equal(error.code, 'INVALID_USER_DATA');

        assert.ok(error.details?.country);

    }

    passed++;
}

console.log(
    `Pruebas de integración country superadas: ${passed}/${testCases.length}`
);