import assert from 'node:assert/strict';

import {
    passwordHash,
    passwordCompare
} from '../../../utils/security/passwordHash.js';

const password = 'Prueba123!';

// 1. Generar hash.
const hashedPassword = await passwordHash(password);

// 2. Verificar algoritmo.
assert.ok(
    hashedPassword.startsWith('$2b$') ||
    hashedPassword.startsWith('$2a$')
);

// 3. El hash debe ser diferente del texto original.
assert.notEqual(hashedPassword, password);

// 4. Verificar contraseña correcta.
const validPassword = await passwordCompare(
    password,
    hashedPassword
);

assert.equal(validPassword, true);

// 5. Verificar contraseña incorrecta.
const invalidPassword = await passwordCompare(
    'Incorrecta123!',
    hashedPassword
);

assert.equal(invalidPassword, false);

// 6. Verificar contraseña Unicode de 72 bytes.
const unicodePassword = 'ñ'.repeat(36);

const unicodeHash = await passwordHash(unicodePassword);

assert.equal(
    await passwordCompare(unicodePassword, unicodeHash),
    true
);

console.log('Pruebas bcrypt superadas: 6/6');