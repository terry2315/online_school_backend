import mongoose from 'mongoose';

import { verifyGoogleToken } from '../../utils/verifyToken.js';

import { userRepository } from '../../repositories/user.repository.js';

import { authIdentityRepository } from '../../repositories/authidentity.repository.js';

import { validateGoogleRegistration } from '../../validators/auth/validateGoogleRegistration.js';

import { generateToken } from '../../utils/generateToken.js';

import { AUTH_PROVIDERS } from '../../constants/authProviders.constants.js';

import { createError } from '../../errors/createError.js';

import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';


export const registerGoogleService = async (data) => {

    // 1. Validar que recibimos un objeto.
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw createError(ERROR_DICTIONARY.INVALID_GOOGLE_REGISTRATION_DATA);
    }

    // 2. Verificar el ID Token emitido por Google.
    const googleData = await verifyGoogleToken(data.idToken);

    // 3. Exigir un correo verificado.
    if (!googleData.emailVerified) {
        throw createError(
            ERROR_DICTIONARY.GOOGLE_EMAIL_NOT_VERIFIED
        );
    }

    // 4. Comprobar si la identidad Google ya existe.
    const existingGoogleIdentity =
        await authIdentityRepository.findByProviderUserId(
            AUTH_PROVIDERS.GOOGLE,
            googleData.providerUserId
        );

    if (existingGoogleIdentity) {
        throw createError(
            ERROR_DICTIONARY.GOOGLE_ACCOUNT_ALREADY_EXISTS
        );
    }

    // 5. Normalizar el correo obtenido de Google.
    if (
        typeof googleData.email !== 'string' ||
        !googleData.email.trim()
    ) {
        throw createError(
            ERROR_DICTIONARY.INVALID_GOOGLE_TOKEN
        );
    }

    const email = googleData.email.trim().toLowerCase();

    // 6. Comprobar si el email ya pertenece a un usuario.
    const existingUser = await userRepository.findByEmail(email);

    if (existingUser) {
        throw createError(
            ERROR_DICTIONARY.USER_ALREADY_EXISTS
        );
    }

    // 7. Validar los datos personales adicionales.
    const validatedData = validateGoogleRegistration(data);

    // 8. Construir los datos permitidos del usuario.
    const userData = {
        first_name: validatedData.first_name,
        last_name: validatedData.last_name,
        birthDate: validatedData.birthDate,
        email,
        emailVerified: true,
        ...(validatedData.country !== undefined && {
            country: validatedData.country
        })
    };

    // 9. Iniciar una sesión de MongoDB.
    const session = await mongoose.startSession();

    try {

        let createdUser;

        // 10. Ejecutar transacción.
        await session.withTransaction(async () => {

            // Crear perfil de usuario.
            createdUser = await userRepository.create(
                userData,
                { session }
            );

            // Crear identidad Google.
            await authIdentityRepository.create(
                {
                    user: createdUser._id,
                    provider: AUTH_PROVIDERS.GOOGLE,
                    providerUserId: googleData.providerUserId
                },
                { session }
            );

        });

        // 11. Generar JWT propio de Online School.
        const accessToken = generateToken(createdUser._id);

        // 12. Construir respuesta pública.
        const userResponse = {
            id: createdUser._id,
            first_name: createdUser.first_name,
            last_name: createdUser.last_name,
            email: createdUser.email,
            emailVerified: createdUser.emailVerified,
            role: createdUser.role,
            ...(createdUser.country !== undefined && {
                country: createdUser.country
            })
        };

        // 13. Devolver el resultado.
        return {
            user: userResponse,
            accessToken,
            tokenType: 'Bearer'
        };

    } catch (error) {

        // 14. Manejar conflictos de índices únicos.
        if (error.code === 11000) {

            const duplicatedEmail =
                Object.prototype.hasOwnProperty.call(
                    error.keyPattern ?? {},
                    'email'
                ) ||
                Object.prototype.hasOwnProperty.call(
                    error.keyValue ?? {},
                    'email'
                );

            if (duplicatedEmail) {
                throw createError(
                    ERROR_DICTIONARY.USER_ALREADY_EXISTS
                );
            }

            throw createError(
                ERROR_DICTIONARY.GOOGLE_ACCOUNT_ALREADY_EXISTS
            );
        }

        // 15. Propagar errores inesperados.
        throw error;

    } finally {

        // 16. Finalizar sesión.
        await session.endSession();

    }

};