import mongoose from 'mongoose';
import { userRepository } from '../../../repositories/user/user.repository.js';
import { userConsentRepository } from '../../../repositories/legal/userConsent.repository.js';
import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { getRequiredLegalDocumentsService } from '../documents/getRequiredLegalDocuments.service.js';
import { getPendingLegalDocuments } from '../common/legalAcceptancePolicy.utils.js';
import { isValidLegalContext } from '../../../validators/legal/common/legalValidation.utils.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

// Normalize user identifier
const normalizeUserId = (userId) => {
    const normalizedId = userId instanceof mongoose.Types.ObjectId
        ? userId.toString()
        : typeof userId === 'string' ? userId.trim().toLowerCase() : '';

    if (!/^[a-f0-9]{24}$/.test(normalizedId)) {
        throw createError(ERROR_DICTIONARY.INVALID_ID);
    }

    return normalizedId;
};

// Resolve pending acceptances within a transaction
const resolvePendingAcceptances = async (userId, context, referenceDate, session) => {
    const options = { session };
    const user = await userRepository.findById(userId, options);

    if (!user) throw createError(ERROR_DICTIONARY.USER_NOT_FOUND);
    if (user.isActive !== true) throw createError(ERROR_DICTIONARY.ACCOUNT_DISABLED);

    const requiredDocuments = await getRequiredLegalDocumentsService(context, { referenceDate, session });
    if (requiredDocuments.length === 0) return [];

    // Preserve complete history for each required document type
    const requiredTypes = new Set(requiredDocuments.map(document => document.type));
    const candidates = await legalDocumentRepository.findEffectivenessCandidates(options);
    const legalDocuments = candidates.filter(document => requiredTypes.has(document.type));
    const documentIds = [...new Set(legalDocuments.map(document => document._id.toString()))];

    // Retrieve all relevant consents without pagination
    const userConsents = await userConsentRepository.findByUserAndDocuments(userId, documentIds, options);

    return getPendingLegalDocuments(requiredDocuments, legalDocuments, userConsents, context, referenceDate);
};

// Get pending legal acceptances
export const getPendingLegalAcceptancesService = async (userId, context, { referenceDate = new Date(), session } = {}) => {
    const normalizedUserId = normalizeUserId(userId);

    if (!isValidLegalContext(context)) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT);
    }

    if (!(referenceDate instanceof Date) || Number.isNaN(referenceDate.getTime()) || referenceDate.getTime() > Date.now()) {
        throw new TypeError('La fecha de referencia no es válida.');
    }

    const evaluationDate = new Date(referenceDate);

    // Reuse an active external transaction
    if (session) {
        if (!session.inTransaction()) {
            throw new Error('La sesión externa debe tener una transacción activa.');
        }

        return resolvePendingAcceptances(normalizedUserId, context, evaluationDate, session);
    }

    // Evaluate against a consistent database snapshot
    const internalSession = await mongoose.startSession();

    try {
        return await internalSession.withTransaction(
            () => resolvePendingAcceptances(normalizedUserId, context, evaluationDate, internalSession),
            {
                readPreference: 'primary',
                readConcern: { level: 'snapshot' },
                writeConcern: { w: 'majority' }
            }
        );
    } finally {
        await internalSession.endSession();
    }
};