import { isValidCountry } from '../../../utils/validation/isValidCountry.js';
import { createError } from '../../../errors/createError.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';

export const validateCountry = (country) => {

    // 1. El campo es opcional.
    if (country === undefined) {
        return undefined;
    }

    // 2. Rechazar tipos incorrectos, incluyendo null.
    if (typeof country !== 'string') {
        throw createError(
            ERROR_DICTIONARY.INVALID_COUNTRY
        );
    }

    // 3. Normalizar.
    const normalizedCountry = country.trim().toUpperCase();

    // 4. Una cadena vacía equivale a un campo ausente.
    if (normalizedCountry === '') {
        return undefined;
    }

    // 5. Comprobar formato y existencia.
    if (!isValidCountry(normalizedCountry)) {
        throw createError(
            ERROR_DICTIONARY.INVALID_COUNTRY
        );
    }

    // 6. Retornar el código normalizado.
    return normalizedCountry;
};