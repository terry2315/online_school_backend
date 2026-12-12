import { REGEX } from '../../constants/regex.constants.js';

import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';

import { createError } from '../../errors/createError.js';

import { validateBirthDate } from '../validateBirthDate.js';

import { calculateAge } from '../../utils/calculateAge.js';

import { validateCountry } from '../user/common/validateCountry.js';

// Normalizar cadenas de texto.
const clean = (value) =>
    typeof value === 'string' ? value.trim() : '';

// Validar longitud de nombres.
const isValidName = (value) =>
    value.length >= 2 && value.length <= 50;

export const validateGoogleRegistration = (data = {}) => {

    // 1. Comprobar que recibimos un objeto válido.
    if (
        data === null ||
        typeof data !== 'object' ||
        Array.isArray(data)
    ) {
        throw createError(
            ERROR_DICTIONARY.INVALID_GOOGLE_REGISTRATION_DATA
        );
    }

    // 2. Preparar acumulación de errores.
    const errors = {};

    // 3. Normalizar nombres.
    const first_name = clean(data.first_name);
    const last_name = clean(data.last_name);

    // 4. Validar nombre.
    if (
        !REGEX.first_name.test(first_name) ||
        !isValidName(first_name)
    ) {
        errors.first_name =
            ERROR_DICTIONARY.INVALID_FIRST_NAME.message;
    }

    // 5. Validar apellido.
    if (
        !REGEX.last_name.test(last_name) ||
        !isValidName(last_name)
    ) {
        errors.last_name =
            ERROR_DICTIONARY.INVALID_LAST_NAME.message;
    }

    // 6. Validar fecha de nacimiento.
    let normalizedBirthDate;

    try {

        normalizedBirthDate = validateBirthDate(
            data.birthDate
        );

        const age = calculateAge(normalizedBirthDate);

        if (age < 18 || age > 120) {
            errors.birthDate =
                ERROR_DICTIONARY.INVALID_AGE.message;
        }

    } catch (error) {

        if (!error.isOperational) {
            throw error;
        }

        errors.birthDate = error.message;
    }

    // 7. Validar país opcional.
    let country;

    try {

        country = validateCountry(data.country);

    } catch (error) {

        if (!error.isOperational) {
            throw error;
        }

        errors.country = error.message;
    }

    // 8. Lanzar errores acumulados.
    if (Object.keys(errors).length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.INVALID_GOOGLE_REGISTRATION_DATA,
            details: errors
        });
    }

    // 9. Retornar datos normalizados.
    return {
        first_name,
        last_name,
        birthDate: normalizedBirthDate,
        ...(country !== undefined && { country })
    };
};