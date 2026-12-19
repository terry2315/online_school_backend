import { REGEX } from '../../constants/common/regex.constants.js';
import { PASSWORD } from '../../constants/auth/passwordLength.constants.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';
import { createFieldError } from '../../errors/createFieldError.js';
import { validateBirthDate } from '../../validators/common/validateBirthDate.js';
import { requiredFields } from './common/requiredFields.js';
import { validatePassword } from './validatePassword.js';
import { calculateAge } from '../../utils/date/calculateAge.js';
import { validateCountry } from './common/validateCountry.js';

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

export const validateCreateUser = (data = {}) => {

    // 1. Validar objeto de entrada.
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        throw createError(ERROR_DICTIONARY.INVALID_USER_DATA);
    }

    // 2. Identificar campos obligatorios.
    const requiredData = ['first_name', 'last_name', 'email', 'birthDate', 'password'];
    const missingFields = requiredFields(data, requiredData);
    const errors = {};

    for (const field of missingFields) {
        const definition = field === 'password'
            ? ERROR_DICTIONARY.REQUIRED_PASSWORD
            : field === 'birthDate'
                ? ERROR_DICTIONARY.BIRTH_DATE_REQUIRED
                : ERROR_DICTIONARY.REQUIRED_FIELD;

        errors[field] = createFieldError(definition, { field });
    }

    // 3. Normalizar datos personales.
    const first_name = clean(data.first_name);
    const last_name = clean(data.last_name);
    const email = clean(data.email).toLowerCase();
    const phone = clean(data.phone);

    // 4. Validar nombre.
    if (!errors.first_name) {
        const validName = typeof data.first_name === 'string' &&
            REGEX.first_name.test(first_name) &&
            isValidName(first_name);

        if (!validName) {
            errors.first_name = createFieldError(
                ERROR_DICTIONARY.INVALID_FIRST_NAME,
                { min: 2, max: 50 }
            );
        }
    }

    // 5. Validar apellido.
    if (!errors.last_name) {
        const validLastName = typeof data.last_name === 'string' &&
            REGEX.last_name.test(last_name) &&
            isValidName(last_name);

        if (!validLastName) {
            errors.last_name = createFieldError(
                ERROR_DICTIONARY.INVALID_LAST_NAME,
                { min: 2, max: 50 }
            );
        }
    }

    // 6. Validar correo electrónico.
    if (!errors.email) {
        const validEmail = typeof data.email === 'string' && REGEX.email.test(email);

        if (!validEmail) {
            errors.email = createFieldError(ERROR_DICTIONARY.INVALID_EMAIL);
        }
    }

    // 7. Validar contraseña.
    let validatedPassword;

    if (!errors.password) {
        try {
            validatedPassword = validatePassword(data.password);
        } catch (error) {
            const params = {};

            switch (error.code) {
                case 'PASSWORD_TOO_SHORT':
                    params.min = PASSWORD.PASSWORD_MIN_LENGTH;
                    break;
                case 'PASSWORD_TOO_LONG':
                    params.max = PASSWORD.PASSWORD_MAX_LENGTH;
                    break;
                case 'PASSWORD_TOO_MANY_BYTES':
                    params.maxBytes = 72;
                    break;
                default:
                    break;
            }

            errors.password = fieldErrorFromOperational(error, params);
        }
    }

    // 8. Validar teléfono opcional.
    if (data.phone !== undefined) {
        const validPhone = typeof data.phone === 'string' &&
            (phone === '' || REGEX.phone.test(phone));

        if (!validPhone) {
            errors.phone = createFieldError(ERROR_DICTIONARY.INVALID_PHONE);
        }
    }

    // 9. Validar país opcional.
    let country;

    try {
        country = validateCountry(data.country);
    } catch (error) {
        errors.country = fieldErrorFromOperational(error);
    }

    // 10. Validar fecha de nacimiento y edad.
    let normalizedBirthDate;

    if (!errors.birthDate) {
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
    }

    // 11. Lanzar errores acumulados.
    if (Object.keys(errors).length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.INVALID_USER_DATA,
            details: errors
        });
    }

    // 12. Devolver datos normalizados.
    return {
        first_name,
        last_name,
        email,
        birthDate: normalizedBirthDate,
        ...(phone !== '' && { phone }),
        ...(country !== undefined && { country }),
        password: validatedPassword
    };
};