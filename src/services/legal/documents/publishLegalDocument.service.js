import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { validatePublishLegalDocument } from '../../../validators/legal/validatePublishLegalDocument.js';
import { getLegalDocumentByIdService } from './getLegalDocumentById.service.js';
import { validateExpectedRevision, assertExpectedRevision, createLegalDocumentConflict } from '../common/legalDocumentRevision.utils.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../constants/legal/legalDocumentStatus.constants.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

export const publishLegalDocumentService = async (id, publicationData, expectedRevision) => {
    // Validate revision and retrieve current document
    validateExpectedRevision(expectedRevision);
    const currentDocument = await getLegalDocumentByIdService(id);

    // Verify revision and allowed transition
    assertExpectedRevision(currentDocument, expectedRevision);

    if (currentDocument.status !== LEGAL_DOCUMENT_STATUS.DRAFT) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_TRANSITION);
    }

    // Validate publication dates
    const validatedData = validatePublishLegalDocument(publicationData);

    // Publish document with concurrency protection
    const publishedDocument = await legalDocumentRepository.publish(
        currentDocument._id, validatedData, { expectedRevision }
    );

    if (!publishedDocument) {
        throw createLegalDocumentConflict(currentDocument._id, expectedRevision);
    }

    return publishedDocument;
};