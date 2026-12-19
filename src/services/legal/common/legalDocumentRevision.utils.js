import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

// Validate mandatory expected revision
export const validateExpectedRevision = (expectedRevision) => {
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_REVISION);
    }
};

// Create document concurrency conflict
export const createLegalDocumentConflict = (id, expectedRevision) => createError({
    ...ERROR_DICTIONARY.LEGAL_DOCUMENT_CONFLICT,
    details: { documentId: id.toString(), expectedRevision }
});

// Verify current document revision
export const assertExpectedRevision = (document, expectedRevision) => {
    if (!Number.isSafeInteger(document.revision) || document.revision < 0) {
        throw new Error('El documento legal no contiene una revisión válida.');
    }

    if (document.revision !== expectedRevision) {
        throw createLegalDocumentConflict(document._id, expectedRevision);
    }
};