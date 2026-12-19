import countries from 'i18n-iso-countries';
import { REGEX } from '../../constants/common/regex.constants.js';

export const isValidCountry = (country) => {

    // 1. Verificar el tipo de dato.
    if (typeof country !== 'string') {
        return false;
    }

    // 2. Normalizar el código.
    const normalizedCountry = country.trim().toUpperCase();

    // 3. Comprobar formato ISO Alpha-2.
    if (!REGEX.country.test(normalizedCountry)) {
        return false;
    }

    // 4. Comprobar que exista en el catálogo.
    return countries.isValid(normalizedCountry);

};