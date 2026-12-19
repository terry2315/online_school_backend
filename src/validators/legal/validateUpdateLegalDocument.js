import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';
import { createFieldError } from '../../errors/createFieldError.js';
import { validateCreateLegalDocument } from './validateCreateLegalDocument.js';
import { isPlainObject, getUnknownFields } from './common/legalValidation.utils.js';

// ========================================
// VALIDATION CONFIGURATION
// ========================================

const ALLOWED_UPDATE_FIELDS = Object.freeze([
    'translations',
    'defaultLanguage',
    'requiresAcceptance',
    'requiresReacceptance',
    'applicableContexts'
]);

// ========================================
// NORMALIZE CURRENT TRANSLATIONS
// ========================================

const normalizeCurrentTranslations = (translations) => {

    // Los documentos de Mongoose almacenan
    // las traducciones mediante un Map.

    if (translations instanceof Map) {

        return Object.fromEntries(
            Array.from(
                translations.entries(),
                ([language, translation]) => [
                    language,
                    {
                        title: translation.title,
                        content: translation.content
                    }
                ]
            )
        );
    }

    // También permitimos documentos planos,
    // por ejemplo, resultados de consultas lean().

    if (isPlainObject(translations)) {

        return Object.fromEntries(
            Object.entries(translations).map(
                ([language, translation]) => [
                    language,
                    {
                        title: translation.title,
                        content: translation.content
                    }
                ]
            )
        );
    }

    throw new TypeError(
        'Las traducciones del documento actual no son válidas.'
    );
};

// ========================================
// EXTRACT CURRENT DOCUMENT DATA
// ========================================

const extractCurrentDocumentData = (document) => {

    if (
        document === null ||
        typeof document !== 'object' ||
        Array.isArray(document)
    ) {

        throw new TypeError(
            'El documento legal actual es obligatorio.'
        );
    }

    return {
        type: document.type,

        version: document.version,

        translations: normalizeCurrentTranslations(
            document.translations
        ),

        defaultLanguage: document.defaultLanguage,

        requiresAcceptance: document.requiresAcceptance,

        requiresReacceptance: document.requiresReacceptance,

        applicableContexts: document.applicableContexts
    };
};

// ========================================
// UPDATE LEGAL DOCUMENT VALIDATOR
// ========================================

export const validateUpdateLegalDocument = (
    updateData,
    currentDocument
) => {

    // ========================================
    // 1. VALIDATE INPUT OBJECT
    // ========================================

    if (!isPlainObject(updateData)) {

        throw createError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA
        );
    }

    const errors = {};

    // ========================================
    // 2. REJECT EMPTY UPDATE
    // ========================================

    if (Object.keys(updateData).length === 0) {

        errors.updateData = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA,
            {
                reason: 'EMPTY_UPDATE'
            }
        );
    }

    // ========================================
    // 3. REJECT UNKNOWN PROPERTIES
    // ========================================

    const unknownFields = getUnknownFields(
        updateData,
        ALLOWED_UPDATE_FIELDS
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
    // 4. EXTRACT AUTHORIZED UPDATE DATA
    // ========================================

    const authorizedUpdate = {};

    for (const field of ALLOWED_UPDATE_FIELDS) {

        if (!Object.hasOwn(updateData, field)) {
            continue;
        }

        // Un campo proporcionado explícitamente
        // no debe convertirse en un valor omitido.

        if (updateData[field] === undefined) {

            errors[field] = createFieldError(
                ERROR_DICTIONARY.INVALID_DATA
            );

            continue;
        }

        authorizedUpdate[field] = updateData[field];
    }

    // ========================================
    // 5. THROW STRUCTURAL ERRORS
    // ========================================

    if (Object.keys(errors).length > 0) {

        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA,
            details: errors
        });
    }

    // ========================================
    // 6. EXTRACT CURRENT DOCUMENT
    // ========================================

    const currentData = extractCurrentDocumentData(
        currentDocument
    );

    // ========================================
    // 7. MERGE CURRENT AND UPDATED DATA
    // ========================================

    const mergedData = {
        ...currentData,
        ...authorizedUpdate
    };

    // ========================================
    // 8. VALIDATE COMPLETE RESULT
    // ========================================

    const validatedData =
        validateCreateLegalDocument(mergedData);

    // ========================================
    // 9. BUILD NORMALIZED UPDATE
    // ========================================

    const normalizedUpdate = {};

    for (const field of ALLOWED_UPDATE_FIELDS) {

        if (Object.hasOwn(authorizedUpdate, field)) {

            normalizedUpdate[field] =
                validatedData[field];
        }
    }

    // ========================================
    // 10. RETURN AUTHORIZED MODIFICATIONS
    // ========================================

    return normalizedUpdate;
};