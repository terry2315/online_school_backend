import { REGEX } from '../../../constants/common/regex.constants.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';
import { requiredFields } from '../../user/common/requiredFields.js';

export const validateLogin = (data = {}) => {

    // 1. Comprobar que recibimos un objeto valido
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw createError(ERROR_DICTIONARY.INVALID_LOGIN_DATA);
    }

    // 2. Identificar campos faltantes
    const requiredData = ['email', 'password'];
    const missingFields = requiredFields(data, requiredData);

    //4. Construir errores por campo
    const errors = Object.fromEntries(missingFields.map((field) => [field, `El campo '${field}' es obligatorio.`]));

    //5. Normalizar email
    const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';

    // 6. Validar formato de email
    if (
        !errors.email &&
        (
            typeof data.email !== 'string' ||
            !REGEX.email.test(email)
        )
    ) {
        errors.email = ERROR_DICTIONARY.INVALID_EMAIL.message;
    }

    // 7. Validar el tipo de contraseña

    if (!errors.password &&
        typeof data.password !== 'string'
    ) {
        errors.password = ERROR_DICTIONARY.INVALID_PASSWORD_TYPE.message;
    }

    // 8. Lanzar errores de validacion
    if (Object.keys(errors).length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.INVALID_LOGIN_DATA,
            details: errors
        });
    }

    // 9. Retornar datos validados
    return {
        email,
        password: data.password
    }

}