import { LEGAL_DOCUMENT_STATUS } from '../../../constants/legal/legalDocumentStatus.constants.js';
import { isValidLegalContext } from '../../../validators/legal/common/legalValidation.utils.js';
import { hasEnteredIntoEffect, compareDocumentPrecedence, selectLatestEffectiveDocuments } from './legalDocumentEffectiveness.utils.js';

// Validate date
const isValidDate = (value) => value instanceof Date && !Number.isNaN(value.getTime());

// Normalize document identifier
const getDocumentId = (document) => document._id.toString();

// Validate policy inputs
const validatePolicyInputs = (legalDocuments, userConsents, context, referenceDate) => {
    if (!Array.isArray(legalDocuments)) {
        throw new TypeError('El historial de documentos legales debe ser un array.');
    }

    if (!Array.isArray(userConsents)) {
        throw new TypeError('El historial de aceptaciones legales debe ser un array.');
    }

    if (!isValidLegalContext(context)) {
        throw new TypeError('El contexto legal no es válido.');
    }

    if (!isValidDate(referenceDate)) {
        throw new TypeError('La fecha de referencia no es válida.');
    }
};

// Determine document applicability
const isApplicableDocument = (document, context) => {
    return document.applicableContexts.includes(context);
};

// Determine historical document eligibility
const isEligibleHistoricalDocument = (document, requiredDocument, context, referenceDate) => {
    if (document.type !== requiredDocument.type) return false;
    if (document.requiresAcceptance !== true) return false;
    if (!isApplicableDocument(document, context)) return false;
    if (!hasEnteredIntoEffect(document, referenceDate)) return false;

    return compareDocumentPrecedence(document, requiredDocument) <= 0;
};

// Validate historical consent
const isValidHistoricalConsent = (consent, document, documentHistory, referenceDate) => {
    if (!isValidDate(consent.acceptedAt)) return false;
    if (consent.acceptedAt > referenceDate) return false;
    if (consent.acceptedAt < document.effectiveAt) return false;
    if (!document.applicableContexts.includes(consent.context)) return false;

    if (document.status === LEGAL_DOCUMENT_STATUS.ARCHIVED) {
        if (consent.acceptedAt >= document.archivedAt) return false;
    }

    // Resolve the effective version at the time of acceptance
    const [effectiveDocument] = selectLatestEffectiveDocuments(
        documentHistory, consent.acceptedAt
    );

    if (!effectiveDocument || getDocumentId(effectiveDocument) !== getDocumentId(document)) {
        return false;
    }

    const translations = document.translations;
    const hasLanguage = translations instanceof Map
        ? translations.has(consent.language)
        : translations !== null &&
        typeof translations === 'object' &&
        Object.hasOwn(translations, consent.language);

    return hasLanguage;
};

// Build document index
const buildDocumentIndex = (legalDocuments) => {
    return new Map(
        legalDocuments.map(document => [getDocumentId(document), document])
    );
};

// Find latest reacceptance requirement
const findLatestReacceptanceDocument = (documents) => {
    let selectedDocument = null;

    for (const document of documents) {
        if (document.requiresReacceptance !== true) continue;

        if (!selectedDocument || compareDocumentPrecedence(document, selectedDocument) > 0) {
            selectedDocument = document;
        }
    }

    return selectedDocument;
};

// Determine acceptance satisfaction
export const isLegalAcceptanceSatisfied = (
    requiredDocument,
    legalDocuments,
    userConsents,
    context,
    referenceDate = new Date()
) => {
    validatePolicyInputs(legalDocuments, userConsents, context, referenceDate);

    if (!requiredDocument || typeof requiredDocument !== 'object') {
        throw new TypeError('El documento legal requerido no es válido.');
    }

    // Informational documents do not require acceptance
    if (requiredDocument.requiresAcceptance !== true) return true;

    // Validate required document
    if (
        requiredDocument.status !== LEGAL_DOCUMENT_STATUS.PUBLISHED ||
        !hasEnteredIntoEffect(requiredDocument, referenceDate) ||
        !isApplicableDocument(requiredDocument, context)
    ) {
        throw new Error('El documento obligatorio no está vigente o no aplica al contexto.');
    }

    // Build complete history for the required document type
    const completeDocumentIndex = buildDocumentIndex(
        legalDocuments.filter(document => document.type === requiredDocument.type)
    );

    completeDocumentIndex.set(getDocumentId(requiredDocument), requiredDocument);

    const documentHistory = [...completeDocumentIndex.values()];

    // Select eligible historical documents
    const documentIndex = buildDocumentIndex(
        documentHistory.filter(document =>
            isEligibleHistoricalDocument(document, requiredDocument, context, referenceDate)
        )
    );

    // Resolve latest mandatory reacceptance
    const reacceptanceDocument = findLatestReacceptanceDocument(
        [...documentIndex.values()]
    );

    // Evaluate existing consents
    for (const consent of userConsents) {
        const documentId = consent.document?.toString();
        const document = documentIndex.get(documentId);

        if (!document) continue;
        if (!isValidHistoricalConsent(consent, document, documentHistory, referenceDate)) continue;

        // Exact current version accepted
        if (documentId === getDocumentId(requiredDocument)) return true;

        // No historical reacceptance requirement
        if (!reacceptanceDocument) return true;

        // Consent satisfies latest reacceptance requirement
        if (compareDocumentPrecedence(document, reacceptanceDocument) >= 0) {
            return true;
        }
    }

    return false;
};

// Retrieve pending legal documents
export const getPendingLegalDocuments = (
    requiredDocuments,
    legalDocuments,
    userConsents,
    context,
    referenceDate = new Date()
) => {
    if (!Array.isArray(requiredDocuments)) {
        throw new TypeError('Los documentos legales requeridos deben ser un array.');
    }

    validatePolicyInputs(legalDocuments, userConsents, context, referenceDate);

    // Select unsatisfied mandatory documents
    return requiredDocuments.filter(document =>
        !isLegalAcceptanceSatisfied(
            document,
            legalDocuments,
            userConsents,
            context,
            referenceDate
        )
    );
};