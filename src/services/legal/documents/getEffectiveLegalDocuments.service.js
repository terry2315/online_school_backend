import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { selectEffectiveLegalDocuments } from '../common/legalDocumentEffectiveness.utils.js';
import { isValidLegalContext } from '../../../validators/legal/common/legalValidation.utils.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

export const getEffectiveLegalDocumentsService = async (context, { referenceDate = new Date(), session } = {}) => {
    // Validate legal context
    if (!isValidLegalContext(context)) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT);
    }

    // Validate and preserve reference date
    if (!(referenceDate instanceof Date) || Number.isNaN(referenceDate.getTime())) {
        throw new TypeError('La fecha de referencia no es válida.');
    }

    const evaluationDate = new Date(referenceDate);

    // Retrieve global effectiveness candidates
    const candidates = await legalDocumentRepository.findEffectivenessCandidates(
        session ? { session } : {}
    );

    // Resolve effective versions before filtering by context
    const effectiveDocuments = selectEffectiveLegalDocuments(candidates, evaluationDate);

    // Return applicable documents in deterministic order
    return effectiveDocuments
        .filter(document => document.applicableContexts.includes(context))
        .sort((first, second) => first.type.localeCompare(second.type));
};