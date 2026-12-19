import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { generateCsrfToken } from '../../../utils/csrf/generateCsrfToken.js';
import { verifyCsrfToken } from '../../../utils/csrf/verifyCsrfToken.js';

const sessionA = randomUUID();
const sessionB = randomUUID();
const tokenA = generateCsrfToken(sessionA);
const tokenB = generateCsrfToken(sessionA);
let passed = 0;

const test = (description, callback) => {
    callback();
    passed++;
    console.log(`✓ ${description}`);
};

// 1. Verificar formato.
test('El token CSRF tiene formato válido', () => {
    assert.match(tokenA, /^[0-9a-f]{64}\.[0-9a-f]{64}$/);
});

// 2. Verificar token correcto.
test('Acepta un token de su propia sesión', () => {
    assert.equal(verifyCsrfToken(tokenA, sessionA), true);
});

// 3. Verificar sesiones diferentes.
test('Rechaza un token utilizado en otra sesión', () => {
    assert.equal(verifyCsrfToken(tokenA, sessionB), false);
});

// 4. Verificar aleatoriedad.
test('Genera tokens diferentes para una misma sesión', () => {
    assert.notEqual(tokenA, tokenB);
});

// 5. Verificar manipulación del nonce.
test('Rechaza un nonce modificado', () => {
    const [nonce, signature] = tokenA.split('.');
    const modifiedNonce = `${nonce[0] === 'a' ? 'b' : 'a'}${nonce.slice(1)}`;
    assert.equal(verifyCsrfToken(`${modifiedNonce}.${signature}`, sessionA), false);
});

// 6. Verificar manipulación de firma.
test('Rechaza una firma modificada', () => {
    const [nonce, signature] = tokenA.split('.');
    const modifiedSignature = `${signature[0] === 'a' ? 'b' : 'a'}${signature.slice(1)}`;
    assert.equal(verifyCsrfToken(`${nonce}.${modifiedSignature}`, sessionA), false);
});

// 7. Verificar token ausente.
test('Rechaza tokens ausentes', () => {
    assert.equal(verifyCsrfToken(undefined, sessionA), false);
});

// 8. Verificar formato incorrecto.
test('Rechaza tokens malformados', () => {
    assert.equal(verifyCsrfToken('token-invalido', sessionA), false);
});

// 9. Verificar componentes adicionales.
test('Rechaza tokens con componentes adicionales', () => {
    assert.equal(verifyCsrfToken(`${tokenA}.extra`, sessionA), false);
});

// 10. Verificar identificador ausente.
test('Rechaza sesiones sin identificador', () => {
    assert.equal(verifyCsrfToken(tokenA, ''), false);
});

// 11. Verificar parámetros del generador.
test('El generador exige un identificador válido', () => {
    assert.throws(() => generateCsrfToken(null), TypeError);
});

console.log(`Pruebas CSRF superadas: ${passed}/11`);