import { LEGAL_CONTEXTS } from '../../../constants/legal/legalContexts.constants.js';

// ========================================
// LEGAL VALIDATION PATTERNS
// ========================================

const LANGUAGE_PATTERN =
    /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/;

const VERSION_PATTERN =
    /^\d+\.\d+\.\d+$/;

const VALID_CONTEXTS = new Set(
    Object.values(LEGAL_CONTEXTS)
);

// ========================================
// OBJECT VALIDATION
// ========================================

export const isPlainObject = (value) => {

    if (
        value === null ||
        typeof value !== 'object' ||
        Array.isArray(value)
    ) {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return (
        prototype === Object.prototype ||
        prototype === null
    );
};

// ========================================
// STRING NORMALIZATION
// ========================================

export const cleanString = (value) => {
    return typeof value === 'string'
        ? value.trim()
        : '';
};

// ========================================
// REQUIRED VALUE
// ========================================

export const isMissingValue = (value) => {

    return (
        value === undefined ||
        value === null ||
        (
            typeof value === 'string' &&
            value.trim() === ''
        )
    );
};

// ========================================
// UNKNOWN PROPERTIES
// ========================================

export const getUnknownFields = (
    data,
    allowedFields
) => {

    const allowed = new Set(allowedFields);

    return Object.keys(data).filter(
        field => !allowed.has(field)
    );
};

// ========================================
// LEGAL VERSION
// ========================================

export const isValidLegalVersion = (value) => {

    return (
        typeof value === 'string' &&
        VERSION_PATTERN.test(value)
    );
};

// ========================================
// LANGUAGE NORMALIZATION
// ========================================

export const normalizeLanguage = (value) => {

    return typeof value === 'string'
        ? value.trim().toLowerCase()
        : '';
};

// ========================================
// LANGUAGE VALIDATION
// ========================================

export const isValidLegalLanguage = (value) => {

    return (
        typeof value === 'string' &&
        LANGUAGE_PATTERN.test(value)
    );
};

// ========================================
// CONTEXT VALIDATION
// ========================================

export const isValidLegalContext = (value) => {

    return (
        typeof value === 'string' &&
        VALID_CONTEXTS.has(value)
    );
};

// ========================================
// STRICT BOOLEAN
// ========================================

export const isStrictBoolean = (value) => {

    return typeof value === 'boolean';
};

// ========================================
// DUPLICATED VALUES
// ========================================

export const hasDuplicatedValues = (values) => {

    return new Set(values).size !== values.length;
};