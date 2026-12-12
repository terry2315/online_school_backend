import bcrypt from 'bcrypt';
import { createError } from '../errors/createError.js';
import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

// Factor de costo.
const SALT_ROUNDS = 10;

// Generar hash de contraseña.
export const passwordHash = async (password) => {

    if (
        typeof password !== 'string' || Buffer.byteLength(password, 'utf8') > 72) {
        throw createError(ERROR_DICTIONARY.INVALID_PASSWORD);
    }

    try {
        return await bcrypt.hash(password, 10);
    } catch {
        throw createError(ERROR_DICTIONARY.PASSWORD_HASH_ERROR);
    }
};

// Verificar contraseña.
export const passwordCompare = async (password, hashedPassword) => {

    try {

        return await bcrypt.compare(password, hashedPassword);

    } catch {

        throw createError(ERROR_DICTIONARY.PASSWORD_HASH_ERROR);

    }

};