import { userRepository } from "../../repositories/user/user.repository.js";
import { authIdentityRepository } from "../../repositories/auth/authIdentity.repository.js";
import { verifyGoogleToken } from '../../utils/security/verifyToken.js';
import { passwordCompare } from "../../utils/security/passwordHash.js";
import { AUTH_PROVIDERS } from "../../constants/auth/authProviders.constants.js";
import { createError } from "../../errors/createError.js";
import { ERROR_DICTIONARY } from "../../errors/error.dictionary.js";

export const linkGoogleService = async (userId, data) => {

    // 1. Validar datos recibidos.
    if (!data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw createError(ERROR_DICTIONARY.INVALID_LINK_DATA);
    }

    const { password, idToken } = data;

    // 2. Validar contraseña local.
    if (typeof password !== 'string' || password.length === 0) {
        throw createError(ERROR_DICTIONARY.INVALID_LINK_DATA);
    }

    //3. Buscar el usuario autenticado.
    const user = await userRepository.findById(userId);

    if (!user || !user.isActive) {
        throw createError(ERROR_DICTIONARY.UNAUTHORIZED);
    }

    // 4. Buscar su identidad local.
    const localIdentity = await authIdentityRepository.findLocalByUserId(user._id);

    if (!localIdentity || !localIdentity.passwordHash) {
        throw createError(ERROR_DICTIONARY.REAUTHENTICATION_REQUIRED);
    }

    // 5. Confirmar nuevamente la contraseña.
    const isPasswordValid = await passwordCompare(password, localIdentity.passwordHash);

    if (!isPasswordValid) {
        throw createError(ERROR_DICTIONARY.INVALID_CREDENTIALS);
    }

    // 6. Verificar el token google.
    const googleData = await verifyGoogleToken(idToken);

    // 7. Comprobar si google ya esta vinculado
    const existinGoogleIdentity = await authIdentityRepository.findByProviderUserId(AUTH_PROVIDERS.GOOGLE, googleData.providerUserId);

    if (existinGoogleIdentity) {

        // La identidad ya pertenece al usuario
        if (existinGoogleIdentity.user.toString() === user._id.toString()) {
            throw createError(ERROR_DICTIONARY.GOOGLE_ALREADY_LINKED);
        }

        // La identidad pertenece a otro usuario.
        throw createError(ERROR_DICTIONARY.GOOGLE_IDENTITY_CONFLICT);
    }

    // 8. Comprobar si este usuario ya tiene google vinculado.
    const userIdentities = await authIdentityRepository.findByUserId(user._id);

    const hasGoogleIdentity = userIdentities.some((identity) => identity.provider === AUTH_PROVIDERS.GOOGLE);

    if (hasGoogleIdentity) {
        throw createError(ERROR_DICTIONARY.GOOGLE_ALREADY_LINKED);
    }

    // 9. Crear la nueva identidad google
    try {

        await authIdentityRepository.create({
            user: user._id,
            provider: AUTH_PROVIDERS.GOOGLE,
            providerUserId: googleData.providerUserId
        });

    } catch (error) {
        // Proteger contra vinculacione simultaneas
        if (error.code === 11000) {
            throw createError(ERROR_DICTIONARY.GOOGLE_IDENTITY_CONFLICT);
        }
        throw error;
    }

    // 10. Devolver la respuesta segura
    return {
        userId: user._id.toString(),
        provider: AUTH_PROVIDERS.GOOGLE,
        linked: true
    };

}