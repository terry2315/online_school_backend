import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../../../config/env.config.js';

// Identificador de un usuario de prueba.
const userId = '6b1ddf6044ea4d0faf047cb7';

// Generar un JWT que ya haya expirado.
const expiredToken = jwt.sign(
    { sub: userId },
    env.JWT_SECRET,
    {
        jwtid: randomUUID(),
        algorithm: 'HS256',
        expiresIn: -1
    }
);

console.log('JWT EXPIRADO PARA PRUEBAS:');
console.log(expiredToken);