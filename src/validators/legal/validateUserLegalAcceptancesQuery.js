import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';
import { createFieldError } from '../../errors/createFieldError.js';
import { isPlainObject, getUnknownFields } from './common/legalValidation.utils.js';
import { validateLegalPagination } from './common/legalPagination.utils.js';

// Allowed query fields
const ALLOWED_QUERY_FIELDS = Object.freeze(['page', 'limit']);

// Validate user legal acceptances query
export const validateUserLegalAcceptancesQuery = (query = {}) => {
    if (!isPlainObject(query)) {
        throw createError(ERROR_DICTIONARY.INVALID_DATA);
    }

    const errors = {};
    const unknownFields = getUnknownFields(query, ALLOWED_QUERY_FIELDS);

    // Reject unknown query fields
    if (unknownFields.length > 0) {
        errors.unknownFields = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA,
            { fields: unknownFields }
        );
    }

    // Validate pagination
    const pagination = validateLegalPagination(query, errors);

    // Throw accumulated errors
    if (Object.keys(errors).length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.INVALID_DATA,
            details: errors
        });
    }

    return { pagination };
};