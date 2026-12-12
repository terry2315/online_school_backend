import jwt from 'jsonwebtoken';
import { env } from '../config/env.config.js';
import { userRepository } from '../repositories/user.repository.js';
import { createError } from '../errors/createError.js';
import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

export const authenticateJWT = async (req, res, next) => {

    try {

        // 1. Obtener Autorization.
        const authorization = req.headers.authorization;

        if (!authorization || typeof authorization !== 'string') {
            throw createError(ERROR_DICTIONARY.MISSING_AUTH_TOKEN);
        }

        // 3. Comprobar formato Bearer.
        const [schema, token, extra] = authorization.trim().split(/\s+/);

        if (schema !== 'Bearer' || !token || extra) {
            throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        }

        // 4. Verificar JWT.
        let decoded;

        try {
            decoded = jwt.verify(
                token,
                env.JWT_SECRET,
                {
                    algorithms: ['HS256']
                }
            );
        } catch (error) {
            throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        }

        // 5. Verificar identificador de usuario.
        if (!decoded || typeof decoded !== 'object' || typeof decoded.sub !== 'string') {
            throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        }

        //6. Concultar usuario.
        const user = await userRepository.findById(decoded.sub);

        if (!user) {
            throw createError(ERROR_DICTIONARY.INVALID_AUTH_TOKEN);
        }

        //7. Verificar que la cuenta este activa
        if (!user.isActive) {
            throw createError(ERROR_DICTIONARY.ACCOUNT_DISABLED);
        }

        //8. Adjuntar el usuario autenticado

        req.user = {
            id: user._id.toString(),
            role: user.role,
            email: user.email
        };

        // 9. Continuar hacia el controlador
        return next();

    } catch (error) {
        return next(error);
    }

}