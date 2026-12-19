import { OAuth2Client } from 'google-auth-library';
import { createError } from '../../errors/createError.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { env } from '../../config/env.config.js';

const googleClient = new OAuth2Client();

export const verifyGoogleToken = async (idToken) => {

    // 1. Validar que recibimos un token.
    if (typeof idToken !== 'string' || !idToken.trim()) {
        throw createError(ERROR_DICTIONARY.INVALID_GOOGLE_TOKEN);
    }

    try {

        // 2. Verificar el token mediante Google.
        const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: env.GOOGLE_CLIENT_ID
        });

        // 3. Extraer los datos verificados.
        const payload = ticket.getPayload();

        if (!payload?.sub || !payload?.email) {
            throw createError(ERROR_DICTIONARY.INVALID_GOOGLE_TOKEN);
        }

        // 4. Devolver la identidad verificada.
        return {
            providerUserId: payload.sub,
            email: payload.email,
            emailVerified: payload.email_verified === true,
            first_name: payload.given_name,
            last_name: payload.family_name
        };

    } catch (error) {

        if (error.isOperational) {
            throw error;
        }

        // Diagnóstico temporal durante el desarrollo.
        console.error('Error verificando Google ID Token:', {
            name: error.name,
            message: error.message
        });

        throw createError(ERROR_DICTIONARY.INVALID_GOOGLE_TOKEN);
    }
};