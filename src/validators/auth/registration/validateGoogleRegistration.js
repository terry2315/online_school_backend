import { REGEX } from '../../../constants/common/regex.constants.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';
import { createFieldError } from '../../../errors/createFieldError.js';
import { validateBirthDate } from '../../common/validateBirthDate.js';
import { calculateAge } from '../../../utils/date/calculateAge.js';
import { validateCountry } from '../../user/common/validateCountry.js';

// Normalizar cadenas de texto.
const clean = (value) => typeof value === 'string' ? value.trim() : '';

// Validar longitud de nombres.
const isValidName = (value) => value.length >= 2 && value.length <= 50;

// Construir errores de campo desde errores operacionales.
const fieldErrorFromOperational = (error, params = {}) => {
    if (!error?.isOperational) throw error;

    const definition = ERROR_DICTIONARY[error.code];
    if (!definition) throw error;

    return createFieldError(definition, params);
};

export const validateGoogleRegistration = (data = {}) => {

    // 1. Validar objeto de entrada.
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw createError(ERROR_DICTIONARY.INVALID_GOOGLE_REGISTRATION_DATA);
    }

    // 2. Preparar errores y normalizar nombres.
    const errors = {};
    const first_name = clean(data.first_name);
    const last_name = clean(data.last_name);

    // 3. Validar nombre.
    const validName = typeof data.first_name === 'string' &&
        REGEX.first_name.test(first_name) && isValidName(first_name);

    if (!validName) {
        errors.first_name = createFieldError(
            ERROR_DICTIONARY.INVALID_FIRST_NAME,
            { min: 2, max: 50 }
        );
    }

    // 4. Validar apellido.
    const validLastName = typeof data.last_name === 'string' &&
        REGEX.last_name.test(last_name) && isValidName(last_name);

    if (!validLastName) {
        errors.last_name = createFieldError(
            ERROR_DICTIONARY.INVALID_LAST_NAME,
            { min: 2, max: 50 }
        );
    }

    // 5. Validar fecha de nacimiento y edad.
    let normalizedBirthDate;

    try {
        normalizedBirthDate = validateBirthDate(data.birthDate);
        const age = calculateAge(normalizedBirthDate);

        if (age < 18 || age > 120) {
            errors.birthDate = createFieldError(
                ERROR_DICTIONARY.INVALID_AGE,
                { min: 18, max: 120 }
            );
        }
    } catch (error) {
        errors.birthDate = fieldErrorFromOperational(error);
    }

    // 6. Validar país opcional.
    let country;

    try {
        country = validateCountry(data.country);
    } catch (error) {
        errors.country = fieldErrorFromOperational(error);
    }

    // 7. Lanzar errores acumulados.
    if (Object.keys(errors).length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.INVALID_GOOGLE_REGISTRATION_DATA,
            details: errors
        });
    }

    // 8. Devolver datos normalizados.
    return {
        first_name,
        last_name,
        birthDate: normalizedBirthDate,
        ...(country !== undefined && { country })
    };
};