import { createError } from '../../errors/createError.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';

import { PASSWORD } from '../../constants/auth/passwordLength.constants.js';
import { REGEX } from '../../constants/common/regex.constants.js';

export const validatePassword = (password) => {

    // 1. Verificar que la contraseña fue proporcionada.
    if (password === undefined || password === null || password === '') {
        throw createError(ERROR_DICTIONARY.REQUIRED_PASSWORD);
    }

    // 2. Verificar el tipo de dato.
    if (typeof password !== 'string') {
        throw createError(ERROR_DICTIONARY.INVALID_PASSWORD_TYPE);
    }

    // 3. Calcular longitud en puntos de código Unicode.
    const passwordLength = Array.from(password).length;

    // 4. Validar longitud mínima.
    if (passwordLength < PASSWORD.PASSWORD_MIN_LENGTH) {
        throw createError(ERROR_DICTIONARY.PASSWORD_TOO_SHORT);
    }

    // 5. Validar longitud máxima.
    if (passwordLength > PASSWORD.PASSWORD_MAX_LENGTH) {
        throw createError(ERROR_DICTIONARY.PASSWORD_TOO_LONG);
    }

    // 6. Exigir al menos una letra Unicode.
    if (!REGEX.password.test(password)) {
        throw createError(ERROR_DICTIONARY.PASSWORD_REQUIRES_LETTER);
    }

    // 7. Comprobar el límite de bytes de bcrypt.
    const passwordBytes = Buffer.byteLength(password, 'utf8');

    if (passwordBytes > PASSWORD.PASSWORD_MAX_BYTES) {
        throw createError(ERROR_DICTIONARY.PASSWORD_TOO_MANY_BYTES);
    }

    // 8. Retornar sin modificar la contraseña.
    return password;
};