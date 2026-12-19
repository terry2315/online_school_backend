import { createError } from '../../errors/createError.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';

export const validateBirthDate = (birthDate) => {
    if (typeof birthDate !== 'string') {
        throw createError(ERROR_DICTIONARY.INVALID_BIRTH_DATE);
    }

    // Comprobar el formato YYYY-MM-DD.
    const regex = /^\d{4}-\d{2}-\d{2}$/;

    if (!regex.test(birthDate)) {
        throw createError(ERROR_DICTIONARY.INVALID_DATE_FORMAT);
    }

    const [year, month, day] = birthDate.split('-').map(Number);

    //Crear la fecha utilizando UTC

    const date = new Date(0);

    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);

    if (date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        throw createError(ERROR_DICTIONARY.INVALID_BIRTH_DATE);
    }

    return date;

}