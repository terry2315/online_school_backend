import assert from 'node:assert/strict';

import { validatePassword } from '../../../validators/user/validatePassword.js';

const testCases = [
    { password: '12345678', valid: false },
    { password: 'abcdefgh', valid: true },
    { password: 'ABCDEFGH', valid: true },
    { password: '1234567a', valid: true },
    { password: '1234567ñ', valid: true },
    { password: 'Hola Mundo', valid: true },
    { password: 'abc', valid: false },
    { password: '', valid: false },
    { password: null, valid: false },
    { password: 12345678, valid: false },

    // Límite de bytes de bcrypt.
    { password: 'a'.repeat(72), valid: false },      // 72 caracteres: supera 64.
    { password: 'ñ'.repeat(36), valid: true },        // 36 caracteres, 72 bytes.
    { password: 'ñ'.repeat(37), valid: false },       // 37 caracteres, 74 bytes.
    { password: 'a'.repeat(63) + 'ñ', valid: true },   // 64 caracteres, 65 bytes.
    { password: 'ñ'.repeat(64), valid: false },       // 64 caracteres, 128 bytes.

    // Límites.
    { password: 'a'.repeat(8), valid: true },
    { password: 'a'.repeat(64), valid: true },
    { password: 'a'.repeat(65), valid: false },

    // Unicode.
    { password: '1234567א', valid: true },
    { password: 'ñ'.repeat(64), valid: false },

    // Espacios permitidos.
    { password: ' Hola Mundo ', valid: true }
];

let passed = 0;

for (const { password, valid } of testCases) {

    let accepted = false;

    try {

        const result = validatePassword(password);

        assert.equal(result, password);

        accepted = true;

    } catch (error) {

        // Un error de programación debe detener la prueba.
        if (error.name !== 'AppError') {
            throw error;
        }

        accepted = false;

    }

    const passwordLength =
        typeof password === 'string'
            ? Array.from(password).length
            : null;

    const passwordBytes =
        typeof password === 'string'
            ? Buffer.byteLength(password, 'utf8')
            : null;

    assert.equal(
        accepted,
        valid,
        `Caso ${passed + 1}: longitud=${passwordLength}, bytes=${passwordBytes}`
    );

    passed++;

}

console.log(`Pruebas superadas: ${passed}/${testCases.length}`);