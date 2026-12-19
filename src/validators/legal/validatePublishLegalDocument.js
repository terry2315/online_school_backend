import {
    ERROR_DICTIONARY
} from '../../errors/error.dictionary.js';

import {
    createError
} from '../../errors/createError.js';

import {
    createFieldError
} from '../../errors/createFieldError.js';

import {
    isPlainObject,
    getUnknownFields
} from './common/legalValidation.utils.js';

// ========================================
// VALIDATION CONFIGURATION
// ========================================

const ALLOWED_FIELDS = Object.freeze([
    'effectiveAt'
]);

const ISO_DATE_PATTERN =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

// ========================================
// VALIDATE DATE INSTANCE
// ========================================

const isValidDate = (value) => {

    return (
        value instanceof Date &&
        Number.isFinite(value.getTime())
    );
};

// ========================================
// PARSE EFFECTIVE DATE
// ========================================

const parseEffectiveDate = (value) => {

    if (
        typeof value !== 'string' ||
        !ISO_DATE_PATTERN.test(value)
    ) {

        return null;
    }

    const date = new Date(value);

    if (!isValidDate(date)) {

        return null;
    }

    // Evitar que JavaScript normalice silenciosamente
    // fechas que realmente no existen.

    if (date.toISOString() !== value) {

        return null;
    }

    return date;
};

// ========================================
// PUBLISH LEGAL DOCUMENT VALIDATOR
// ========================================

export const validatePublishLegalDocument = (
    data = {},
    referenceDate = new Date()
) => {

    // ========================================
    // 1. VALIDATE INPUT OBJECT
    // ========================================

    if (!isPlainObject(data)) {

        throw createError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA
        );
    }

    // ========================================
    // 2. VALIDATE SERVER REFERENCE DATE
    // ========================================

    if (!isValidDate(referenceDate)) {

        throw new TypeError(
            'La fecha de referencia del servidor no es válida.'
        );
    }

    const errors = {};

    // ========================================
    // 3. REJECT UNKNOWN PROPERTIES
    // ========================================

    const unknownFields = getUnknownFields(
        data,
        ALLOWED_FIELDS
    );

    if (unknownFields.length > 0) {

        errors.unknownFields = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA,
            {
                fields: unknownFields
            }
        );
    }

    // ========================================
    // 4. GENERATE PUBLICATION DATE
    // ========================================

    const publishedAt = new Date(
        referenceDate.getTime()
    );

    // ========================================
    // 5. DEFAULT EFFECTIVE DATE
    // ========================================

    let effectiveAt = new Date(
        publishedAt.getTime()
    );

    // ========================================
    // 6. VALIDATE CUSTOM EFFECTIVE DATE
    // ========================================

    if (Object.hasOwn(data, 'effectiveAt')) {

        const parsedDate = parseEffectiveDate(
            data.effectiveAt
        );

        if (parsedDate === null) {

            errors.effectiveAt = createFieldError(
                ERROR_DICTIONARY
                    .INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE,

                {
                    reason: 'INVALID_DATE_FORMAT',
                    format: 'YYYY-MM-DDTHH:mm:ss.sssZ'
                }
            );

        } else if (
            parsedDate.getTime() <
            publishedAt.getTime()
        ) {

            errors.effectiveAt = createFieldError(
                ERROR_DICTIONARY
                    .INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE,

                {
                    reason: 'EFFECTIVE_DATE_BEFORE_PUBLICATION',
                    minDate: publishedAt.toISOString()
                }
            );

        } else {

            effectiveAt = parsedDate;
        }
    }

    // ========================================
    // 7. THROW ACCUMULATED ERRORS
    // ========================================

    if (Object.keys(errors).length > 0) {

        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA,
            details: errors
        });
    }

    // ========================================
    // 8. RETURN NORMALIZED PUBLICATION DATA
    // ========================================

    return {
        publishedAt,
        effectiveAt
    };
};