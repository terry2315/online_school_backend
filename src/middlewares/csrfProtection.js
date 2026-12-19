import { verifyCsrfToken } from '../utils/csrf/verifyCsrfToken.js';
import { createError } from '../errors/createError.js';
import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

// Proteger operaciones autenticadas mediante cookies.
export const csrfProtection = (req, res, next) => {
    try {
        if (req.auth?.method !== 'cookie') return next();

        const sessionId = req.auth.sessionId;
        const csrfToken = req.get('X-CSRF-Token');

        if (!csrfToken) {
            throw createError(ERROR_DICTIONARY.CSRF_TOKEN_MISSING);
        }

        if (!verifyCsrfToken(csrfToken, sessionId)) {
            throw createError(ERROR_DICTIONARY.CSRF_TOKEN_INVALID);
        }

        return next();
    } catch (error) {
        return next(error);
    }
};