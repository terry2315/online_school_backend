import { getEffectiveLegalDocumentsService } from './getEffectiveLegalDocuments.service.js';
import { REQUIRED_LEGAL_DOCUMENTS } from '../../../constants/legal/requiredLegalDocuments.constants.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

export const getRequiredLegalDocumentsService = async (context, options = {}) => {
    // Retrieve effective documents
    const effectiveDocuments = await getEffectiveLegalDocumentsService(context, options);

    // Select mandatory documents
    const requiredDocuments = effectiveDocuments.filter(document => document.requiresAcceptance === true);

    // Verify mandatory document availability
    const requiredTypes = REQUIRED_LEGAL_DOCUMENTS[context];
    const availableTypes = new Set(requiredDocuments.map(document => document.type));
    const missingTypes = requiredTypes.filter(type => !availableTypes.has(type));

    if (missingTypes.length > 0) {
        throw createError({
            ...ERROR_DICTIONARY.LEGAL_DOCUMENT_NOT_AVAILABLE,
            details: { context, missingTypes }
        });
    }

    return requiredDocuments;
};