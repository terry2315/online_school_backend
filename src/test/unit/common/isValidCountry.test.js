import assert from 'node:assert/strict';

import { isValidCountry } from '../../../utils/validation/isValidCountry.js';

const testCases = [
    { country: 'US', valid: true },
    { country: 'VE', valid: true },
    { country: 'IL', valid: true },
    { country: 'PR', valid: true },

    // Normalización.
    { country: 've', valid: true },
    { country: ' us ', valid: true },

    // Códigos inválidos.
    { country: 'ZZ', valid: false },
    { country: 'USA', valid: false },
    { country: 'XX', valid: false },

    // Tipos incorrectos.
    { country: 123, valid: false },
    { country: null, valid: false },
    { country: undefined, valid: false },
    { country: {}, valid: false },
    { country: [], valid: false },

    // Cadena vacía.
    { country: '', valid: false },
    { country: '   ', valid: false }
];

let passed = 0;

for (const { country, valid } of testCases) {

    const result = isValidCountry(country);

    assert.equal(
        result,
        valid,
        `Resultado incorrecto para country: ${String(country)}`
    );

    passed++;
}

console.log(`Pruebas de países superadas: ${passed}/${testCases.length}`);