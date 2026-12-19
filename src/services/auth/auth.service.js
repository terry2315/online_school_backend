import mongoose from 'mongoose';
import { userRepository } from '../../repositories/user/user.repository.js';
import { authIdentityRepository } from '../../repositories/auth/authIdentity.repository.js';
import { validateCreateUser } from '../../validators/user/validateCreateUser.js';
import { createError } from '../../errors/createError.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { passwordHash, passwordCompare } from '../../utils/security/passwordHash.js';
import { AUTH_PROVIDERS } from '../../constants/auth/authProviders.constants.js';

import { verifyGoogleToken } from '../../utils/security/verifyToken.js';
import { generateToken } from '../../utils/security/generateToken.js';
import { validateLogin } from '../../validators/auth/login/validateLogin.js';

export const registerLocalService = async (data) => {
    // 1. Validar y normalizar los datos.
    const validatedData = validateCreateUser(data);

    // 2. Separar datos personales de credenciales.
    const { password, ...userData } = validatedData;

    // 3. Verificar si el email ya existe.
    const existingUser = await userRepository.findByEmail(userData.email);

    if (existingUser) {
        throw createError(ERROR_DICTIONARY.USER_ALREADY_EXISTS);
    }

    // 4. Generar hash de contraseña.
    const hashedPassword = await passwordHash(password);

    // 5. Iniciar sesión de MongoDB.
    const session = await mongoose.startSession();

    try {
        let createdUser;

        // 6. Ejecutar transacción.
        await session.withTransaction(async () => {

            createdUser = await userRepository.create(userData, { session });

            await authIdentityRepository.create(
                {
                    user: createdUser._id,
                    provider: AUTH_PROVIDERS.LOCAL,
                    passwordHash: hashedPassword
                },
                { session }
            );

        });

        // 7. Retornar datos del usuario.
        return createdUser.toObject();

    } catch (error) {

        // 8. Detectar email duplicado.
        const duplicateEmail = error.code === 11000 &&
            (
                Object.prototype.hasOwnProperty.call(error.keyPattern ?? {}, 'email') ||
                Object.prototype.hasOwnProperty.call(error.keyValue ?? {}, 'email')
            );

        if (duplicateEmail) {
            throw createError(ERROR_DICTIONARY.USER_ALREADY_EXISTS);
        }

        // 9. Propagar otros errores.
        throw error;

    } finally {

        // 10. Cerrar sesión.
        await session.endSession();

    }

};

export const loginGoogleService = async (idToken) => {

    // 1. Verificar la identidad de google
    const googleData = await verifyGoogleToken(idToken);

    // 2. Buscar la identidad de google en mongoDB
    const identity = await authIdentityRepository.findByProviderUserId(
        AUTH_PROVIDERS.GOOGLE,
        googleData.providerUserId
    );

    // 3. Comprobar si google esta vinculado
    if (!identity) {
        throw createError(ERROR_DICTIONARY.GOOGLE_ACCOUNT_NOT_LINKED)
    }

    // 4. Buscar el usuario asociado
    const user = await userRepository.findById(identity.user);

    // 5. Verificar que el usuario exista

    if (!user) {
        throw createError(ERROR_DICTIONARY.UNAUTHORIZED);
    }

    if (!user.isActive) {
        throw createError(ERROR_DICTIONARY.ACCOUNT_DISABLED);
    }

    // 7. Generar el token de nuestra aplicadcion
    const accessToken = generateToken(user._id);

    // 8. Preparar una respuesta con campos permititdos
    const userResponse = {
        id: user._id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role
    }

    // 9. Retornar datos de autenticacion
    return {
        user: userResponse,
        accessToken,
        tokenType: 'Bearer'
    };

};

export const loginLocalService = async (data) => {


    // 1. Validar y normalizar los datos recibidos
    const validateData = validateLogin(data);
    const { email, password } = validateData;

    // 2. Buscar el usuario mediante su email
    const user = await userRepository.findByEmail(email);

    if (!user) {
        throw createError(ERROR_DICTIONARY.INVALID_CREDENTIALS);
    }

    // 3. Comprobar que la cuenta este activa
    if (!user.isActive) {
        throw createError(ERROR_DICTIONARY.ACCOUNT_DISABLED);
    }

    // 4. Buscar la identidad local del usuario
    const identity = await authIdentityRepository.findLocalByUserId(user._id);

    if (!identity || !identity.passwordHash) {
        throw createError(ERROR_DICTIONARY.INVALID_CREDENTIALS);
    }

    // 5. Comparar contraseñas
    const isPasswordValid = await passwordCompare(password, identity.passwordHash);

    if (!isPasswordValid) {
        throw createError(ERROR_DICTIONARY.INVALID_CREDENTIALS);
    }

    // 6. Generar JWT de nuestra aplicacion
    const accessToken = generateToken(user._id);

    // 7. Construir respuesta publica del usuario
    const userResponse = {
        id: user._id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role
    };

    // 8. Devolver resultado del inicio de sesion
    return {
        user: userResponse,
        accessToken,
        tokenType: 'Bearer'
    };



};