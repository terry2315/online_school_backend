import bcrypt from 'bcrypt';
import { createError } from '../../errors/createError.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';

const SALT_ROUNDS = 10;
const MAX_PASSWORD_BYTES = 72;

// Generar hash de contraseña.
export const passwordHash = async (password) => {
    if (typeof password !== 'string') {
        throw createError(ERROR_DICTIONARY.INVALID_PASSWORD_TYPE);
    }

    if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
        throw createError(ERROR_DICTIONARY.PASSWORD_TOO_MANY_BYTES);
    }

    try {
        return await bcrypt.hash(password, SALT_ROUNDS);
    } catch {
        throw createError(ERROR_DICTIONARY.PASSWORD_HASH_ERROR);
    }
};

// Verificar contraseña.
export const passwordCompare = async (password, hashedPassword) => {
    if (
        typeof password !== 'string' ||
        Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
    ) {
        return false;
    }

    try {
        return await bcrypt.compare(password, hashedPassword);
    } catch {
        throw createError(ERROR_DICTIONARY.PASSWORD_HASH_ERROR);
    }
};