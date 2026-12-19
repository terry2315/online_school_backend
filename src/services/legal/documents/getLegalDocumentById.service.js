import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

const OBJECT_ID_PATTERN = /^[a-fA-F0-9]{24}$/;

export const getLegalDocumentByIdService = async (id) => {
    // Validate document identifier
    if (typeof id !== 'string' || !OBJECT_ID_PATTERN.test(id) || id.length !== 24) {
        throw createError(ERROR_DICTIONARY.INVALID_ID);
    }

    // Find legal document
    const document = await legalDocumentRepository.findById(id.toLowerCase());

    // Verify document existence
    if (!document) {
        throw createError(ERROR_DICTIONARY.LEGAL_DOCUMENT_NOT_FOUND);
    }

    return document;
};