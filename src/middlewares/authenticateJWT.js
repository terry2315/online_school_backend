import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.config.js';
import { AUTH_COOKIE_NAME } from '../config/authCookie.config.js';
import { userRepository } from '../repositories/user/user.repository.js';
import { createError } from '../errors/createError.js';
import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

export const authenticateJWT = async (req, res, next) => {
    try {
        // 1. Obtener cookie o encabezado Authorization.
        const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
        const authorization = req.headers.authorization;
        let token;
        let method;

        // 2. Priorizar la cookie cuando exista.
        if (cookieToken !== undefined) {
            if (typeof cookieToken !== 'string' || !cookieToken) {
                throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
            }
            token = cookieToken;
            method = 'cookie';
        } else if (authorization !== undefined) {
            if (typeof authorization !== 'string') {
                throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
            }

            const [scheme, bearerToken, extra] = authorization.trim().split(/\s+/);
            if (scheme !== 'Bearer' || !bearerToken || extra) {
                throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
            }

            token = bearerToken;
            method = 'bearer';
        } else {
            throw createError(ERROR_DICTIONARY.MISSING_AUTH_TOKEN);
        }

        // 3. Verificar firma y expiración.
        let decoded;
        try {
            decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
        } catch {
            throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        }

        // 4. Validar el usuario y el identificador de sesión.
        if (!decoded || typeof decoded !== 'object' ||
            typeof decoded.sub !== 'string' ||
            !mongoose.isObjectIdOrHexString(decoded.sub) ||
            typeof decoded.jti !== 'string' ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(decoded.jti)) {
            throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        }

        // 5. Verificar existencia y estado del usuario.
        const user = await userRepository.findById(decoded.sub);
        if (!user) throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        if (!user.isActive) throw createError(ERROR_DICTIONARY.ACCOUNT_DISABLED);

        // 6. Separar identidad del usuario e información de sesión.
        req.user = {
            id: user._id.toString(),
            role: user.role,
            email: user.email
        };

        req.auth = {
            method,
            sessionId: decoded.jti
        };

        return next();
    } catch (error) {
        return next(error);
    }
};