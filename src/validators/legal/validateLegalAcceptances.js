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
    cleanString,
    isMissingValue,
    getUnknownFields,
    normalizeLanguage,
    isValidLegalLanguage
} from './common/legalValidation.utils.js';

// ========================================
// VALIDATION CONFIGURATION
// ========================================

const ALLOWED_ACCEPTANCE_FIELDS = Object.freeze([
    'documentId',
    'accepted',
    'language'
]);

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

const MAX_ACCEPTANCES = 50;

// ========================================
// DOCUMENT IDENTIFIER VALIDATION
// ========================================

const isValidDocumentId = (value) => {

    return (
        typeof value === 'string' &&
        OBJECT_ID_PATTERN.test(value)
    );
};

// ========================================
// LEGAL ACCEPTANCES VALIDATOR
// ========================================

export const validateLegalAcceptances = (
    legalAcceptances
) => {

    // ========================================
    // 1. VALIDATE ACCEPTANCES CONTAINER
    // ========================================

    if (!Array.isArray(legalAcceptances)) {

        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,

            details: {
                legalAcceptances: createFieldError(
                    ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
                    {
                        reason: 'EXPECTED_ARRAY'
                    }
                )
            }
        });
    }

    // ========================================
    // 2. VALIDATE MAXIMUM ACCEPTANCES
    // ========================================

    if (legalAcceptances.length > MAX_ACCEPTANCES) {

        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,

            details: {
                legalAcceptances: createFieldError(
                    ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
                    {
                        reason: 'MAX_ACCEPTANCES_EXCEEDED',
                        max: MAX_ACCEPTANCES
                    }
                )
            }
        });
    }

    const errors = {};

    const normalizedAcceptances = [];

    const documentIds = new Set();

    // ========================================
    // 3. ITERATE ACCEPTANCES
    // ========================================

    for (
        let index = 0;
        index < legalAcceptances.length;
        index++
    ) {

        const acceptance = legalAcceptances[index];

        const fieldPath = `legalAcceptances.${index}`;

        // ====================================
        // 3.1. VALIDATE ACCEPTANCE OBJECT
        // ====================================

        if (!isPlainObject(acceptance)) {

            errors[fieldPath] = createFieldError(
                ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA
            );

            continue;
        }

        // ====================================
        // 3.2. REJECT UNKNOWN PROPERTIES
        // ====================================

        const unknownFields = getUnknownFields(
            acceptance,
            ALLOWED_ACCEPTANCE_FIELDS
        );

        if (unknownFields.length > 0) {

            errors[`${fieldPath}.unknownFields`] =
                createFieldError(
                    ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
                    {
                        fields: unknownFields
                    }
                );
        }

        // ====================================
        // 3.3. NORMALIZE DOCUMENT IDENTIFIER
        // ====================================

        const documentId = cleanString(
            acceptance.documentId
        ).toLowerCase();

        // ====================================
        // 3.4. VALIDATE DOCUMENT IDENTIFIER
        // ====================================

        if (isMissingValue(acceptance.documentId)) {

            errors[`${fieldPath}.documentId`] =
                createFieldError(
                    ERROR_DICTIONARY.REQUIRED_FIELD,
                    {
                        field: 'documentId'
                    }
                );

        } else if (!isValidDocumentId(documentId)) {

            errors[`${fieldPath}.documentId`] =
                createFieldError(
                    ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
                    {
                        reason: 'INVALID_DOCUMENT_ID'
                    }
                );

        } else if (documentIds.has(documentId)) {

            // ================================
            // 3.5. REJECT DUPLICATED DOCUMENTS
            // ================================

            errors[`${fieldPath}.documentId`] =
                createFieldError(
                    ERROR_DICTIONARY.DUPLICATE_LEGAL_ACCEPTANCE,
                    {
                        documentId
                    }
                );

        } else {

            documentIds.add(documentId);
        }

        // ====================================
        // 3.6. VALIDATE EXPLICIT ACCEPTANCE
        // ====================================

        if (
            acceptance.accepted === undefined ||
            acceptance.accepted === false
        ) {

            errors[`${fieldPath}.accepted`] =
                createFieldError(
                    ERROR_DICTIONARY.LEGAL_ACCEPTANCE_REQUIRED
                );

        } else if (acceptance.accepted !== true) {

            errors[`${fieldPath}.accepted`] =
                createFieldError(
                    ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
                    {
                        reason: 'INVALID_ACCEPTANCE_VALUE'
                    }
                );
        }

        // ====================================
        // 3.7. NORMALIZE LANGUAGE
        // ====================================

        const language = normalizeLanguage(
            acceptance.language
        );

        // ====================================
        // 3.8. VALIDATE LANGUAGE
        // ====================================

        if (isMissingValue(acceptance.language)) {

            errors[`${fieldPath}.language`] =
                createFieldError(
                    ERROR_DICTIONARY.REQUIRED_FIELD,
                    {
                        field: 'language'
                    }
                );

        } else if (!isValidLegalLanguage(language)) {

            errors[`${fieldPath}.language`] =
                createFieldError(
                    ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_LANGUAGE
                );
        }

        // ====================================
        // 3.9. BUILD NORMALIZED ACCEPTANCE
        // ====================================

        normalizedAcceptances.push({
            documentId,
            accepted: acceptance.accepted,
            language
        });
    }

    // ========================================
    // 4. THROW ACCUMULATED ERRORS
    // ========================================

    if (Object.keys(errors).length > 0) {

        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
            details: errors
        });
    }

    // ========================================
    // 5. RETURN NORMALIZED ACCEPTANCES
    // ========================================

    return normalizedAcceptances;
};