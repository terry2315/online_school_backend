import {
    LEGAL_DOCUMENT_TYPES
} from '../../constants/legal/legalDocumentTypes.constants.js';

import {
    LEGAL_DOCUMENT_STATUS
} from '../../constants/legal/legalDocumentStatus.constants.js';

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
    isValidLegalVersion,
    normalizeLanguage,
    isValidLegalLanguage,
    isValidLegalContext,
    isStrictBoolean,
    hasDuplicatedValues
} from './common/legalValidation.utils.js';

// ========================================
// VALIDATION CONFIGURATION
// ========================================

const ALLOWED_FIELDS = Object.freeze([
    'type',
    'version',
    'translations',
    'defaultLanguage',
    'requiresAcceptance',
    'requiresReacceptance',
    'applicableContexts'
]);

const ALLOWED_TRANSLATION_FIELDS = Object.freeze([
    'title',
    'content'
]);

const VALID_DOCUMENT_TYPES = new Set(
    Object.values(LEGAL_DOCUMENT_TYPES)
);

const TITLE_MIN_LENGTH = 3;
const TITLE_MAX_LENGTH = 200;

// ========================================
// CREATE LEGAL DOCUMENT VALIDATOR
// ========================================

export const validateCreateLegalDocument = (data = {}) => {

    // ========================================
    // 1. VALIDATE INPUT OBJECT
    // ========================================

    if (!isPlainObject(data)) {

        throw createError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA
        );
    }

    const errors = {};

    // ========================================
    // 2. REJECT UNKNOWN PROPERTIES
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
    // 3. VALIDATE DOCUMENT TYPE
    // ========================================

    const type = cleanString(data.type);

    if (isMissingValue(data.type)) {

        errors.type = createFieldError(
            ERROR_DICTIONARY.REQUIRED_FIELD,
            { field: 'type' }
        );

    } else if (
        typeof data.type !== 'string' ||
        !VALID_DOCUMENT_TYPES.has(type)
    ) {

        errors.type = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_TYPE
        );
    }

    // ========================================
    // 4. VALIDATE DOCUMENT VERSION
    // ========================================

    const version = cleanString(data.version);

    if (isMissingValue(data.version)) {

        errors.version = createFieldError(
            ERROR_DICTIONARY.REQUIRED_FIELD,
            { field: 'version' }
        );

    } else if (
        typeof data.version !== 'string' ||
        !isValidLegalVersion(version)
    ) {

        errors.version = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_VERSION
        );
    }

    // ========================================
    // 5. VALIDATE TRANSLATIONS
    // ========================================

    const translations = {};

    const translationLanguages = new Set();

    if (isMissingValue(data.translations)) {

        errors.translations = createFieldError(
            ERROR_DICTIONARY.REQUIRED_FIELD,
            { field: 'translations' }
        );

    } else if (
        !isPlainObject(data.translations) ||
        Object.keys(data.translations).length === 0
    ) {

        errors.translations = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA
        );

    } else {

        for (
            const [rawLanguage, translation]
            of Object.entries(data.translations)
        ) {

            const language =
                normalizeLanguage(rawLanguage);

            // ====================================
            // 5.1. VALIDATE LANGUAGE CODE
            // ====================================

            if (!isValidLegalLanguage(language)) {

                errors[`translations.${rawLanguage}`] =
                    createFieldError(
                        ERROR_DICTIONARY
                            .INVALID_LEGAL_DOCUMENT_LANGUAGE,
                        {
                            language: rawLanguage
                        }
                    );

                continue;
            }

            // ====================================
            // 5.2. REJECT DUPLICATED LANGUAGES
            // ====================================

            if (translationLanguages.has(language)) {

                errors[`translations.${rawLanguage}`] =
                    createFieldError(
                        ERROR_DICTIONARY.INVALID_DATA,
                        {
                            language,
                            reason: 'DUPLICATE_LANGUAGE'
                        }
                    );

                continue;
            }

            translationLanguages.add(language);

            // ====================================
            // 5.3. VALIDATE TRANSLATION OBJECT
            // ====================================

            if (!isPlainObject(translation)) {

                errors[`translations.${language}`] =
                    createFieldError(
                        ERROR_DICTIONARY
                            .INVALID_LEGAL_DOCUMENT_DATA
                    );

                continue;
            }

            // ====================================
            // 5.4. REJECT UNKNOWN FIELDS
            // ====================================

            const unknownTranslationFields =
                getUnknownFields(
                    translation,
                    ALLOWED_TRANSLATION_FIELDS
                );

            if (unknownTranslationFields.length > 0) {

                errors[
                    `translations.${language}.unknownFields`
                ] = createFieldError(
                    ERROR_DICTIONARY.INVALID_DATA,
                    {
                        fields: unknownTranslationFields
                    }
                );
            }

            // ====================================
            // 5.5. NORMALIZE TRANSLATION
            // ====================================

            const title = cleanString(
                translation.title
            );

            const content = cleanString(
                translation.content
            );

            // ====================================
            // 5.6. VALIDATE TITLE
            // ====================================

            if (isMissingValue(translation.title)) {

                errors[`translations.${language}.title`] =
                    createFieldError(
                        ERROR_DICTIONARY.REQUIRED_FIELD,
                        { field: 'title' }
                    );

            } else if (
                typeof translation.title !== 'string' ||
                title.length < TITLE_MIN_LENGTH ||
                title.length > TITLE_MAX_LENGTH
            ) {

                errors[`translations.${language}.title`] =
                    createFieldError(
                        ERROR_DICTIONARY.INVALID_DATA,
                        {
                            min: TITLE_MIN_LENGTH,
                            max: TITLE_MAX_LENGTH
                        }
                    );
            }

            // ====================================
            // 5.7. VALIDATE CONTENT
            // ====================================

            if (isMissingValue(translation.content)) {

                errors[`translations.${language}.content`] =
                    createFieldError(
                        ERROR_DICTIONARY.REQUIRED_FIELD,
                        { field: 'content' }
                    );

            } else if (
                typeof translation.content !== 'string'
            ) {

                errors[`translations.${language}.content`] =
                    createFieldError(
                        ERROR_DICTIONARY.INVALID_DATA
                    );
            }

            translations[language] = {
                title,
                content
            };
        }
    }

    // ========================================
    // 6. VALIDATE DEFAULT LANGUAGE
    // ========================================

    const defaultLanguage =
        data.defaultLanguage === undefined
            ? 'es'
            : normalizeLanguage(data.defaultLanguage);

    if (
        !isValidLegalLanguage(defaultLanguage)
    ) {

        errors.defaultLanguage = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_LANGUAGE
        );

    } else if (
        !errors.translations &&
        !Object.hasOwn(translations, defaultLanguage)
    ) {

        errors.defaultLanguage = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_LANGUAGE,
            {
                language: defaultLanguage
            }
        );
    }

    // ========================================
    // 7. VALIDATE ACCEPTANCE POLICY
    // ========================================

    const requiresAcceptance =
        data.requiresAcceptance === undefined
            ? false
            : data.requiresAcceptance;

    if (!isStrictBoolean(requiresAcceptance)) {

        errors.requiresAcceptance = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA
        );
    }

    // ========================================
    // 8. VALIDATE REACCEPTANCE POLICY
    // ========================================

    const requiresReacceptance =
        data.requiresReacceptance === undefined
            ? false
            : data.requiresReacceptance;

    if (!isStrictBoolean(requiresReacceptance)) {

        errors.requiresReacceptance = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA
        );
    }

    // ========================================
    // 9. VALIDATE APPLICABLE CONTEXTS
    // ========================================

    const applicableContexts =
        data.applicableContexts === undefined
            ? []
            : data.applicableContexts;

    if (!Array.isArray(applicableContexts)) {

        errors.applicableContexts = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT
        );

    } else {

        const invalidContexts =
            Array.from(applicableContexts).some(
                context => !isValidLegalContext(context)
            );

        if (invalidContexts) {

            errors.applicableContexts = createFieldError(
                ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT
            );

        } else if (
            hasDuplicatedValues(applicableContexts)
        ) {

            errors.applicableContexts = createFieldError(
                ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT,
                {
                    reason: 'DUPLICATE_CONTEXT'
                }
            );
        }
    }

    // ========================================
    // 10. CROSS-FIELD ACCEPTANCE VALIDATION
    // ========================================

    if (
        !errors.requiresAcceptance &&
        !errors.requiresReacceptance &&
        requiresReacceptance === true &&
        requiresAcceptance === false
    ) {

        errors.requiresReacceptance = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA,
            {
                reason: 'REACCEPTANCE_REQUIRES_ACCEPTANCE'
            }
        );
    }

    // ========================================
    // 11. MANDATORY ACCEPTANCE CONTEXT
    // ========================================

    if (
        !errors.requiresAcceptance &&
        !errors.applicableContexts &&
        requiresAcceptance === true &&
        applicableContexts.length === 0
    ) {

        errors.applicableContexts = createFieldError(
            ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT,
            {
                reason: 'ACCEPTANCE_REQUIRES_CONTEXT'
            }
        );
    }

    // ========================================
    // 12. THROW ACCUMULATED ERRORS
    // ========================================

    if (Object.keys(errors).length > 0) {

        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA,
            details: errors
        });
    }

    // ========================================
    // 13. RETURN NORMALIZED DATA
    // ========================================

    return {

        type,

        version,

        status: LEGAL_DOCUMENT_STATUS.DRAFT,

        translations,

        defaultLanguage,

        requiresAcceptance,

        requiresReacceptance,

        applicableContexts: [
            ...applicableContexts
        ]
    };
};