import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { generateToken } from '../../../utils/security/generateToken.js';
import { env } from '../../../config/env.config.js';

const userId = '6b1ddf6044ea4d0faf047cb7';

// 1. Generar dos tokens para el mismo usuario.
const tokenA = generateToken(userId);
const tokenB = generateToken(userId);

// 2. Verificar firma y algoritmo.
const decodedA = jwt.verify(tokenA, env.JWT_SECRET, { algorithms: ['HS256'] });
const decodedB = jwt.verify(tokenB, env.JWT_SECRET, { algorithms: ['HS256'] });

// 3. Verificar identificador del usuario.
assert.equal(decodedA.sub, userId);
assert.equal(decodedB.sub, userId);

// 4. Verificar identificadores únicos de sesión.
assert.equal(typeof decodedA.jti, 'string');
assert.equal(typeof decodedB.jti, 'string');
assert.notEqual(decodedA.jti, decodedB.jti);

// 5. Verificar expiración.
assert.ok(decodedA.exp > decodedA.iat);
assert.ok(decodedB.exp > decodedB.iat);

// 6. Verificar que dos sesiones no compartan el mismo JWT.
assert.notEqual(tokenA, tokenB);

console.log('Pruebas generateToken superadas: 8/8');