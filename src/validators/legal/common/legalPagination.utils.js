import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createFieldError } from '../../../errors/createFieldError.js';

// Pagination configuration
const PAGINATION = Object.freeze({
    DEFAULT_PAGE: 1,
    DEFAULT_LIMIT: 20,
    MIN_PAGE: 1,
    MAX_PAGE: 10000,
    MIN_LIMIT: 1,
    MAX_LIMIT: 100
});

// Parse strict query integer
const parseQueryInteger = (value) => {
    if (typeof value === 'number' && Number.isSafeInteger(value)) {
        return value;
    }

    if (typeof value !== 'string' || !/^[0-9]+$/.test(value)) {
        return null;
    }

    const parsedValue = Number(value);

    return Number.isSafeInteger(parsedValue)
        ? parsedValue
        : null;
};

// Validate pagination field
const validatePaginationField = (query, field, defaultValue, min, max, errors) => {
    if (!Object.hasOwn(query, field)) {
        return defaultValue;
    }

    const value = parseQueryInteger(query[field]);

    if (value === null || value < min || value > max) {
        errors[field] = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA,
            { min, max }
        );

        return defaultValue;
    }

    return value;
};

// Validate and normalize legal pagination
export const validateLegalPagination = (query, errors) => {
    const page = validatePaginationField(
        query,
        'page',
        PAGINATION.DEFAULT_PAGE,
        PAGINATION.MIN_PAGE,
        PAGINATION.MAX_PAGE,
        errors
    );

    const limit = validatePaginationField(
        query,
        'limit',
        PAGINATION.DEFAULT_LIMIT,
        PAGINATION.MIN_LIMIT,
        PAGINATION.MAX_LIMIT,
        errors
    );

    return { page, limit };
};