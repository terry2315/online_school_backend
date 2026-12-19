import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';

export const calculateAge = (birthDate, today = new Date()) => {

    const birth = new Date(birthDate);

    if (Number.isNaN(birth.getTime())) {
        throw createError(ERROR_DICTIONARY.INVALID_BIRTH_DATE);
    }

    if (!(today instanceof Date) || Number.isNaN(today.getTime())) {
        throw new TypeError(ERROR_DICTIONARY.INVALID_REFERENCE_DATE);
    }

    let age = today.getUTCFullYear() - birth.getUTCFullYear();

    const currentMonth = today.getUTCMonth();
    const birthMonth = birth.getUTCMonth();

    if (currentMonth < birthMonth || (currentMonth === birthMonth && today.getUTCDate() < birth.getUTCDate())) {
        age--;
    }

    return age;
};