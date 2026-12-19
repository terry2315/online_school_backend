import assert from 'node:assert/strict';

import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';

let passed = 0;

for (const [key, definition] of Object.entries(ERROR_DICTIONARY)) {

    // El nombre de la propiedad debe coincidir con el código.
    assert.equal(
        definition.code,
        key,
        `El código del error ${key} no coincide con su clave.`
    );

    // Todos los errores deben tener mensajes.
    assert.equal(
        typeof definition.message,
        'string'
    );

    assert.ok(
        definition.message.trim().length > 0
    );

    // Todos deben tener estados HTTP válidos.
    assert.ok(
        Number.isInteger(definition.statusCode) &&
        definition.statusCode >= 400 &&
        definition.statusCode <= 599
    );

    passed++;
}

console.log(
    `Definiciones de errores verificadas: ${passed}`
);