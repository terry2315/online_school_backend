import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { validateCreateLegalDocument } from '../../../validators/legal/validateCreateLegalDocument.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

// MongoDB error configuration
const MONGODB_DUPLICATE_KEY_CODE = 11000;

// Identify duplicated legal version
const isDuplicateLegalVersionError = (error) => {
    if (error?.code !== MONGODB_DUPLICATE_KEY_CODE) {
        return false;
    }

    const keyPattern = error.keyPattern;

    if (keyPattern === null || typeof keyPattern !== 'object') {
        return false;
    }

    return (
        Object.keys(keyPattern).length === 2 &&
        Object.hasOwn(keyPattern, 'type') &&
        Object.hasOwn(keyPattern, 'version')
    );
};

// Create duplicated version error
const createDuplicateVersionError = (type, version) => {
    return createError({
        ...ERROR_DICTIONARY.LEGAL_DOCUMENT_VERSION_ALREADY_EXISTS,
        details: { type, version }
    });
};

// Create legal document service
export const createLegalDocumentService = async (data) => {
    // 1. Validate and normalize input
    const validatedData = validateCreateLegalDocument(data);
    const { type, version } = validatedData;

    // 2. Check existing document version
    const existingDocument = await legalDocumentRepository.findByTypeAndVersion(type, version);

    if (existingDocument) {
        throw createDuplicateVersionError(type, version);
    }

    // 3. Create legal document
    try {
        const createdDocument = await legalDocumentRepository.create(validatedData);
        return createdDocument;
    } catch (error) {
        // 4. Handle concurrent duplicate
        if (isDuplicateLegalVersionError(error)) {
            throw createDuplicateVersionError(type, version);
        }

        // 5. Propagate unexpected errors
        throw error;
    }
};