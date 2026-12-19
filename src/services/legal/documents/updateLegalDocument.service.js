import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { validateUpdateLegalDocument } from '../../../validators/legal/validateUpdateLegalDocument.js';
import { getLegalDocumentByIdService } from './getLegalDocumentById.service.js';
import { validateExpectedRevision, assertExpectedRevision, createLegalDocumentConflict } from '../common/legalDocumentRevision.utils.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../constants/legal/legalDocumentStatus.constants.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

export const updateLegalDocumentService = async (id, updateData, expectedRevision) => {
    // Validate revision and retrieve current document
    validateExpectedRevision(expectedRevision);
    const currentDocument = await getLegalDocumentByIdService(id);

    // Verify revision and document mutability
    assertExpectedRevision(currentDocument, expectedRevision);

    if (currentDocument.status !== LEGAL_DOCUMENT_STATUS.DRAFT) {
        throw createError(ERROR_DICTIONARY.LEGAL_DOCUMENT_IMMUTABLE);
    }

    // Validate partial update against current document
    const validatedData = validateUpdateLegalDocument(updateData, currentDocument);

    // Persist update with concurrency protection
    const updatedDocument = await legalDocumentRepository.updateDraft(
        currentDocument._id, validatedData, { expectedRevision }
    );

    if (!updatedDocument) {
        throw createLegalDocumentConflict(currentDocument._id, expectedRevision);
    }

    return updatedDocument;
};