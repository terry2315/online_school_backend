import jwt from 'jsonwebtoken';
import { authenticateJWT } from './authenticateJWT.js';
import { AUTH_COOKIE_NAME } from '../config/authCookie.config.js';
import { env } from '../config/env.config.js';
import { createError } from '../errors/createError.js';
import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

// Autenticación opcional, exclusiva para logout.
export const optionalAuthenticateJWT = (req, res, next) => {
    const token = req.cookies?.[AUTH_COOKIE_NAME];

    // Permitir logout sin sesión.
    if (token === undefined) return next();

    // Rechazar cookies inválidas.
    if (typeof token !== 'string' || !token) {
        return next(createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN));
    }

    try {
        jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (error) {
        // Permitir eliminar una cookie con JWT expirado.
        if (error instanceof jwt.TokenExpiredError) {
            req.auth = { method: 'expired-cookie' };
            return next();
        }
        return next(createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN));
    }

    // Las sesiones válidas deben superar autenticación y CSRF.
    return authenticateJWT(req, res, next);
};