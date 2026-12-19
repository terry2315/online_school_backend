import assert from 'node:assert/strict';

import { createFieldError } from '../../../errors/createFieldError.js';

import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';

const testCases = [
    {
        definition: ERROR_DICTIONARY.PASSWORD_TOO_SHORT,
        params: { min: 8 },
        expected: {
            code: 'PASSWORD_TOO_SHORT',
            message: 'La contraseña debe contener al menos 8 caracteres.',
            params: { min: 8 }
        }
    },
    {
        definition: ERROR_DICTIONARY.PASSWORD_TOO_LONG,
        params: { max: 64 },
        expected: {
            code: 'PASSWORD_TOO_LONG',
            message: 'La contraseña no puede superar los 64 caracteres.',
            params: { max: 64 }
        }
    },
    {
        definition: ERROR_DICTIONARY.PASSWORD_TOO_MANY_BYTES,
        params: { maxBytes: 72 },
        expected: {
            code: 'PASSWORD_TOO_MANY_BYTES',
            message: 'La contraseña supera el tamaño máximo permitido de 72 bytes.',
            params: { maxBytes: 72 }
        }
    },
    {
        definition: ERROR_DICTIONARY.INVALID_COUNTRY,
        params: {},
        expected: {
            code: 'INVALID_COUNTRY',
            message: ERROR_DICTIONARY.INVALID_COUNTRY.message,
            params: {}
        }
    }
];

let passed = 0;

for (const { definition, params, expected } of testCases) {

    const result = createFieldError(
        definition,
        params
    );

    assert.deepEqual(
        result,
        expected
    );

    passed++;
}

console.log(
    `Pruebas createFieldError superadas: ${passed}/${testCases.length}`
);