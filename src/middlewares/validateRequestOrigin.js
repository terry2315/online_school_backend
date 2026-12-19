import { env } from '../config/env.config.js';
import { createError } from '../errors/createError.js';
import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

const allowedOrigins = new Set(
    env.CORS_ORIGINS.split(',').map(origin => origin.trim()).filter(Boolean)
);

export const validateRequestOrigin = (req, res, next) => {
    const origin = req.get('Origin');
    if (!origin || !allowedOrigins.has(origin)) {
        return next(createError(ERROR_DICTIONARY.CSRF_ORIGIN_FORBIDDEN));
    }
    return next();
};