import { REGEX } from '../../constants/regex.constants.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';
import { validateBirthDate } from '../validateBirthDate.js'
import { requiredFields } from './common/requiredFilds.js';
import { validatePassword } from '../user/validatePassword.js';
import { calculateAge } from '../../utils/calculateAge.js';


// Normalizar cadenas de texto.
const clean = (value) => typeof value === 'string' ? value.trim() : '';

// Validar longitud de nombres.
const isValidName = (value) => value.length >= 2 && value.length <= 50;

export const validateCreateUser = (data = {}) => {

    // Campos obligatorios para el registro tradicional.
    const requiredData = ['first_name', 'last_name', 'email', 'birthDate', 'password'];

    // Identificar campos ausentes o vacíos.
    const missingFields = requiredFields(data, requiredData);

    // Construir el objeto de errores.
    const errors = Object.fromEntries(missingFields.map((field) => [field, `El campo ${field} es obligatorio`]));

    // 3. Normalizar datos.
    const first_name = clean(data.first_name);
    const last_name = clean(data.last_name);
    const email = clean(data.email).toLowerCase();
    const phone = clean(data.phone);
    const country = clean(data.country).toUpperCase();

    // 4. Validar nombre.
    if (!errors.first_name && (!REGEX.first_name.test(first_name) || !isValidName(first_name))) {
        errors.first_name = ERROR_DICTIONARY.INVALID_FIRST_NAME.message;
    }

    // 5. Validar apellido.
    if (!errors.last_name && (!REGEX.last_name.test(last_name) || !isValidName(last_name))) {
        errors.last_name = ERROR_DICTIONARY.INVALID_LAST_NAME.message;
    }

    // 6. Validar email.
    if (!errors.email && !REGEX.email.test(email)) {
        errors.email = ERROR_DICTIONARY.INVALID_EMAIL.message;
    }

    /*
    // 7. Validar contraseña.
    if (!errors.password && (typeof data.password !== 'string' || !REGEX.password.test(data.password))) {
        errors.password = ERROR_DICTIONARY.INVALID_PASSWORD.message;
    }
    */

    // 7. Validar contraseña.
    let validatedPassword;

    try {
        validatedPassword = validatePassword(data.password);
    } catch (error) {
        if (!error.isOperational) {
            throw error;
        }

        errors.password = error.message;
    }

    // Validar teléfono (opcional).
    if (data.phone != null) {
        if (
            typeof data.phone !== 'string' ||
            (phone !== '' && !REGEX.phone.test(phone))
        ) {
            errors.phone = ERROR_DICTIONARY.INVALID_PHONE.message;
        }
    }

    // 9. Validar país opcional.
    if (data.country != null) {
        if (typeof data.country !== 'string' || (country !== '' && !REGEX.country.test(country))) {
            errors.country = ERROR_DICTIONARY.INVALID_COUNTRY.message;
        }
    }

    // 10. Validar fecha de nacimiento.
    let normalizedBirthDate;

    if (!errors.birthDate) {
        try {
            normalizedBirthDate = validateBirthDate(data.birthDate);

            const age = calculateAge(normalizedBirthDate);

            if (age < 18 || age > 120) {
                errors.birthDate = ERROR_DICTIONARY.INVALID_AGE.message;
            }

        } catch (error) {
            if (!error.isOperational) {
                throw error;
            }

            errors.birthDate = error.message;
        }
    }

    // 11. Lanzar errores acumulados.
    if (Object.keys(errors).length > 0) {
        throw createError({ ...ERROR_DICTIONARY.INVALID_USER_DATA, details: errors });
    }

    // 12. Devolver datos normalizados.
    return {
        first_name,
        last_name,
        email,
        birthDate: normalizedBirthDate,
        phone: phone || undefined,
        country: country || undefined,
        password: data.password
    };
};