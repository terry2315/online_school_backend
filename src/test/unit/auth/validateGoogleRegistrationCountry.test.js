import assert from 'node:assert/strict';

import { validateGoogleRegistration } from '../../../validators/auth/registration/validateGoogleRegistration.js';

const baseData = {
    first_name: 'Alejandro',
    last_name: 'Martínez',
    birthDate: '1994-05-18'
};

const testCases = [
    { country: 'VE', valid: true, expected: 'VE' },
    { country: 've', valid: true, expected: 'VE' },
    { country: ' us ', valid: true, expected: 'US' },
    { country: 'PR', valid: true, expected: 'PR' },
    { country: 'IL', valid: true, expected: 'IL' },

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
        ...baseData,
        country
    };

    let result;
    let validationError;

    try {

        result = validateGoogleRegistration(data);

    } catch (error) {

        if (error.name !== 'AppError') {
            throw error;
        }

        validationError = error;
    }

    if (valid) {

        assert.equal(
            validationError,
            undefined,
            `Se rechazó un país válido: ${String(country)}`
        );

        assert.equal(result.country, expected);

        if (expected === undefined) {
            assert.equal(
                Object.hasOwn(result, 'country'),
                false
            );
        }

    } else {

        assert.ok(
            validationError,
            `Se aceptó un país inválido: ${String(country)}`
        );

        assert.equal(
            validationError.code,
            'INVALID_GOOGLE_REGISTRATION_DATA'
        );

        assert.ok(validationError.details?.country);

    }

    passed++;
}

console.log(
    `Pruebas Google country superadas: ${passed}/${testCases.length}`
);