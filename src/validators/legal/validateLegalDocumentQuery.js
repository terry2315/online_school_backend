import { LEGAL_DOCUMENT_TYPES } from '../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../constants/legal/legalDocumentStatus.constants.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';
import { createFieldError } from '../../errors/createFieldError.js';
import { validateLegalPagination } from './common/legalPagination.utils.js';
import { isPlainObject, cleanString, getUnknownFields, isValidLegalVersion, isValidLegalContext } from './common/legalValidation.utils.js';

// Validation configuration
const ALLOWED_QUERY_FIELDS = Object.freeze([
    'type',
    'version',
    'status',
    'context',
    'requiresAcceptance',
    'requiresReacceptance',
    'page',
    'limit'
]);

const VALID_DOCUMENT_TYPES = new Set(Object.values(LEGAL_DOCUMENT_TYPES));
const VALID_DOCUMENT_STATUS = new Set(Object.values(LEGAL_DOCUMENT_STATUS));

// Parse strict query boolean
const parseQueryBoolean = (value) => {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return null;
};

// Legal document query validator
export const validateLegalDocumentQuery = (query = {}) => {
    // Validate input object
    if (!isPlainObject(query)) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA);
    }

    const errors = {};
    const filters = {};

    // Reject unknown query fields
    const unknownFields = getUnknownFields(query, ALLOWED_QUERY_FIELDS);

    if (unknownFields.length > 0) {
        errors.unknownFields = createFieldError(
            ERROR_DICTIONARY.INVALID_DATA,
            { fields: unknownFields }
        );
    }

    // Validate document type
    if (Object.hasOwn(query, 'type')) {
        const type = cleanString(query.type);

        if (typeof query.type !== 'string' || !VALID_DOCUMENT_TYPES.has(type)) {
            errors.type = createFieldError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_TYPE);
        } else {
            filters.type = type;
        }
    }

    // Validate document version
    if (Object.hasOwn(query, 'version')) {
        const version = cleanString(query.version);

        if (typeof query.version !== 'string' || !isValidLegalVersion(version)) {
            errors.version = createFieldError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_VERSION);
        } else {
            filters.version = version;
        }
    }

    // Validate document status
    if (Object.hasOwn(query, 'status')) {
        const status = cleanString(query.status);

        if (typeof query.status !== 'string' || !VALID_DOCUMENT_STATUS.has(status)) {
            errors.status = createFieldError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_STATUS);
        } else {
            filters.status = status;
        }
    }

    // Validate legal context
    if (Object.hasOwn(query, 'context')) {
        const context = cleanString(query.context);

        if (typeof query.context !== 'string' || !isValidLegalContext(context)) {
            errors.context = createFieldError(ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT);
        } else {
            filters.applicableContexts = context;
        }
    }

    // Validate acceptance policy
    if (Object.hasOwn(query, 'requiresAcceptance')) {
        const requiresAcceptance = parseQueryBoolean(query.requiresAcceptance);

        if (requiresAcceptance === null) {
            errors.requiresAcceptance = createFieldError(
                ERROR_DICTIONARY.INVALID_DATA,
                { reason: 'INVALID_BOOLEAN' }
            );
        } else {
            filters.requiresAcceptance = requiresAcceptance;
        }
    }

    // Validate reacceptance policy
    if (Object.hasOwn(query, 'requiresReacceptance')) {
        const requiresReacceptance = parseQueryBoolean(query.requiresReacceptance);

        if (requiresReacceptance === null) {
            errors.requiresReacceptance = createFieldError(
                ERROR_DICTIONARY.INVALID_DATA,
                { reason: 'INVALID_BOOLEAN' }
            );
        } else {
            filters.requiresReacceptance = requiresReacceptance;
        }
    }

    // Validate pagination
    const pagination = validateLegalPagination(query, errors);

    // Throw accumulated errors
    if (Object.keys(errors).length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_DATA,
            details: errors
        });
    }

    // Return normalized query
    return { filters, pagination };
};