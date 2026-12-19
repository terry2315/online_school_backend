import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { getLegalDocumentByIdService } from './getLegalDocumentById.service.js';
import { validateExpectedRevision, assertExpectedRevision, createLegalDocumentConflict } from '../common/legalDocumentRevision.utils.js';
import { LEGAL_DOCUMENT_STATUS } from '../../../constants/legal/legalDocumentStatus.constants.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

export const archiveLegalDocumentService = async (id, expectedRevision) => {
    // Validate revision and retrieve current document
    validateExpectedRevision(expectedRevision);
    const currentDocument = await getLegalDocumentByIdService(id);

    // Verify revision and allowed transition
    assertExpectedRevision(currentDocument, expectedRevision);

    if (currentDocument.status !== LEGAL_DOCUMENT_STATUS.PUBLISHED) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_TRANSITION);
    }

    // Archive document with concurrency protection
    const archivedDocument = await legalDocumentRepository.archive(
        currentDocument._id, new Date(), { expectedRevision }
    );

    if (!archivedDocument) {
        throw createLegalDocumentConflict(currentDocument._id, expectedRevision);
    }

    return archivedDocument;
};