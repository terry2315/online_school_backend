import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.config.js';

// Generar un JWT con identificador único de sesión.
export const generateToken = (userId) => {
    if (!userId || typeof userId.toString !== 'function') {
        throw new TypeError('El identificador del usuario es obligatorio.');
    }

    return jwt.sign(
        { sub: userId.toString() },
        env.JWT_SECRET,
        {
            jwtid: randomUUID(),
            expiresIn: env.JWT_EXPIRES_IN || '1h',
            algorithm: 'HS256'
        }
    );
};