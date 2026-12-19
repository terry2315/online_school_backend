import mongoose from 'mongoose';
import { userRepository } from '../../../repositories/user/user.repository.js';
import { getPendingLegalDocuments } from '../common/legalAcceptancePolicy.utils.js';
import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { userConsentRepository } from '../../../repositories/legal/userConsent.repository.js';
import { getRequiredLegalDocumentsService } from '../documents/getRequiredLegalDocuments.service.js';
import { validateLegalAcceptances } from '../../../validators/legal/validateLegalAcceptances.js';
import { isValidLegalContext } from '../../../validators/legal/common/legalValidation.utils.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

// Transaction configuration
const TRANSACTION_OPTIONS = Object.freeze({
    readPreference: 'primary',
    readConcern: { level: 'snapshot' },
    writeConcern: { w: 'majority' }
});

// Validate user identifier
const normalizeUserId = (userId) => {
    const normalizedId = userId instanceof mongoose.Types.ObjectId
        ? userId.toString()
        : typeof userId === 'string'
            ? userId.trim().toLowerCase()
            : '';

    if (!/^[a-f0-9]{24}$/.test(normalizedId)) {
        throw createError(ERROR_DICTIONARY.INVALID_ID);
    }

    return normalizedId;
};

// Validate reference date
const validateReferenceDate = (referenceDate) => {
    if (!(referenceDate instanceof Date) || Number.isNaN(referenceDate.getTime())) {
        throw new TypeError('La fecha de referencia no es válida.');
    }

    if (referenceDate.getTime() > Date.now()) {
        throw new TypeError('La fecha de referencia no puede ser futura.');
    }
};

// Create structured legal error
const createLegalError = (definition, details) => createError({
    ...definition,
    details
});

// Resolve duplicate consent error details
const getConsentDuplicateDetails = (error) => {
    if (!error) return null;

    // Preserve transaction retryable errors
    if (error.hasErrorLabel?.('TransientTransactionError')) {
        return null;
    }

    // Resolve individual or bulk write error
    const writeErrors = error.writeErrors;

    if (Array.isArray(writeErrors) && writeErrors.length > 1) {
        return null;
    }

    const writeError = Array.isArray(writeErrors) && writeErrors.length === 1
        ? writeErrors[0]
        : error;

    const rawError = writeError.err ?? writeError;
    const code = writeError.code ?? rawError.code;

    if (code !== 11000) return null;

    // Identify the consent unique index
    const keyPattern = writeError.keyPattern ??
        rawError.keyPattern ??
        writeError.errInfo?.keyPattern ??
        rawError.errInfo?.keyPattern;

    const message = writeError.errmsg ??
        rawError.errmsg ??
        writeError.message ??
        error.message ??
        '';

    const isConsentIndex = keyPattern
        ? Object.keys(keyPattern).length === 2 &&
        keyPattern.user === 1 &&
        keyPattern.document === 1
        : /\bindex:\s+user_1_document_1\s+dup key:/.test(message);

    if (!isConsentIndex) return null;

    // Resolve duplicated document identifier
    const keyValue = writeError.keyValue ??
        rawError.keyValue ??
        writeError.errInfo?.keyValue ??
        rawError.errInfo?.keyValue ??
        error.keyValue;

    const operation = typeof writeError.getOperation === 'function'
        ? writeError.getOperation()
        : rawError.op;

    const documentId = keyValue?.document ??
        operation?.document ??
        null;

    return {
        documentId: documentId?.toString() ?? null
    };
};

// Validate submitted document
const validateSubmittedDocument = async (
    acceptance,
    requiredDocuments,
    context,
    session
) => {
    const { documentId, language } = acceptance;
    const requiredDocument = requiredDocuments.get(documentId);

    if (!requiredDocument) {
        const existingDocument = await legalDocumentRepository.findById(
            documentId, { session }
        );

        if (!existingDocument) {
            throw createLegalError(
                ERROR_DICTIONARY.LEGAL_DOCUMENT_NOT_FOUND,
                { documentId }
            );
        }

        const currentDocument = [...requiredDocuments.values()]
            .find(document => document.type === existingDocument.type);

        if (currentDocument) {
            throw createLegalError(
                ERROR_DICTIONARY.LEGAL_DOCUMENT_VERSION_OUTDATED,
                {
                    documentId,
                    currentDocumentId: currentDocument._id.toString(),
                    currentVersion: currentDocument.version
                }
            );
        }

        throw createLegalError(
            ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
            { documentId, context }
        );
    }

    if (!requiredDocument.translations.has(language)) {
        throw createLegalError(
            ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_LANGUAGE,
            { documentId, language }
        );
    }

    return requiredDocument;
};

// Validate mandatory acceptance completeness
const assertRequiredAcceptances = (
    requiredDocuments,
    acceptances,
    context
) => {
    const acceptedIds = new Set(
        acceptances.map(acceptance => acceptance.documentId)
    );

    const missingDocumentIds = [...requiredDocuments.keys()]
        .filter(documentId => !acceptedIds.has(documentId));

    if (missingDocumentIds.length > 0) {
        throw createLegalError(
            ERROR_DICTIONARY.LEGAL_ACCEPTANCE_REQUIRED,
            { context, missingDocumentIds }
        );
    }
};

// Validate previously registered acceptances
const assertNoExistingAcceptances = (acceptances, existingAcceptances) => {
    const existingDocumentIds = new Set(
        existingAcceptances.map(consent => consent.document.toString())
    );

    const duplicateDocumentIds = acceptances
        .map(acceptance => acceptance.documentId)
        .filter(documentId => existingDocumentIds.has(documentId));

    if (duplicateDocumentIds.length > 0) {
        throw createLegalError(
            ERROR_DICTIONARY.DUPLICATE_LEGAL_ACCEPTANCE,
            { documentIds: duplicateDocumentIds }
        );
    }
};

// Build immutable consent records
const buildConsentData = (userId, context, acceptances, acceptedAt) => {
    return acceptances.map(acceptance => ({
        user: userId,
        document: acceptance.documentId,
        acceptedAt: new Date(acceptedAt),
        context,
        language: acceptance.language
    }));
};

// Validate user availability
const assertActiveUser = async (userId, session) => {
    const user = await userRepository.findById(userId, { session });

    if (!user) {
        throw createError(ERROR_DICTIONARY.USER_NOT_FOUND);
    }

    if (user.isActive !== true) {
        throw createError(ERROR_DICTIONARY.ACCOUNT_DISABLED);
    }
};

// Register acceptances within transaction
const executeRegistration = async (
    userId,
    context,
    acceptances,
    referenceDate,
    session
) => {
    // Validate user availability
    await assertActiveUser(userId, session);

    // Retrieve required documents
    const documents = await getRequiredLegalDocumentsService(
        context, { referenceDate, session }
    );

    const requiredDocuments = new Map(
        documents.map(document => [
            document._id.toString(),
            document
        ])
    );

    // Validate submitted documents
    for (const acceptance of acceptances) {
        await validateSubmittedDocument(
            acceptance, requiredDocuments, context, session
        );
    }

    // No mandatory documents
    if (documents.length === 0) return [];

    // Retrieve complete legal history
    const requiredTypes = new Set(
        documents.map(document => document.type)
    );

    const legalDocuments = await legalDocumentRepository.findEffectivenessCandidates(
        { session }
    );

    const documentHistory = legalDocuments.filter(document =>
        requiredTypes.has(document.type)
    );

    // Retrieve user acceptance history
    const documentIds = documentHistory.map(
        document => document._id
    );

    const existingAcceptances = await userConsentRepository.findByUserAndDocuments(
        userId, documentIds, { session }
    );

    // Prevent duplicated acceptances
    assertNoExistingAcceptances(
        acceptances, existingAcceptances
    );

    // Resolve pending legal obligations
    const pendingDocuments = getPendingLegalDocuments(
        documents,
        documentHistory,
        existingAcceptances,
        context,
        referenceDate
    );

    const pendingDocumentIndex = new Map(
        pendingDocuments.map(document => [
            document._id.toString(),
            document
        ])
    );

    // Reject unnecessary acceptances
    for (const acceptance of acceptances) {
        if (!pendingDocumentIndex.has(acceptance.documentId)) {
            throw createLegalError(
                ERROR_DICTIONARY.INVALID_LEGAL_ACCEPTANCE_DATA,
                {
                    documentId: acceptance.documentId,
                    reason: 'LEGAL_OBLIGATION_ALREADY_SATISFIED'
                }
            );
        }
    }

    // Validate pending acceptance completeness
    assertRequiredAcceptances(
        pendingDocumentIndex, acceptances, context
    );

    // All obligations already satisfied
    if (acceptances.length === 0) return [];

    // Build consent records
    const consentData = buildConsentData(
        userId, context, acceptances, referenceDate
    );

    // Persist legal acceptances
    try {
        return await userConsentRepository.createMany(consentData, { session });
    } catch (error) {
        const duplicateDetails = getConsentDuplicateDetails(error);

        if (duplicateDetails !== null) {
            throw createLegalError(
                ERROR_DICTIONARY.DUPLICATE_LEGAL_ACCEPTANCE,
                duplicateDetails
            );
        }

        throw error;
    }


};

// Register legal acceptances service
export const registerLegalAcceptancesService = async (
    userId,
    context,
    acceptances,
    { referenceDate = new Date(), session } = {}
) => {
    // Validate input
    const normalizedUserId = normalizeUserId(userId);

    if (!isValidLegalContext(context)) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_CONTEXT);
    }

    validateReferenceDate(referenceDate);

    const normalizedAcceptances = validateLegalAcceptances(acceptances);
    const evaluationDate = new Date(referenceDate);

    // Reuse external transaction
    if (session) {
        if (!session.inTransaction()) {
            throw new Error('La sesión externa debe tener una transacción activa.');
        }

        return executeRegistration(
            normalizedUserId,
            context,
            normalizedAcceptances,
            evaluationDate,
            session
        );
    }

    // Execute independent transaction
    const internalSession = await mongoose.startSession();

    try {
        return await internalSession.withTransaction(async () => {
            return executeRegistration(
                normalizedUserId,
                context,
                normalizedAcceptances,
                evaluationDate,
                internalSession
            );
        }, TRANSACTION_OPTIONS);
    } finally {
        await internalSession.endSession();
    }
};