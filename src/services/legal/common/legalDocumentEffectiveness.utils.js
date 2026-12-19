import { LEGAL_DOCUMENT_STATUS } from '../../../constants/legal/legalDocumentStatus.constants.js';

// Validate reference date
const isValidDate = (value) => value instanceof Date && !Number.isNaN(value.getTime());

// Determine whether a document entered into effect
export const hasEnteredIntoEffect = (document, referenceDate) => {
    if (![LEGAL_DOCUMENT_STATUS.PUBLISHED, LEGAL_DOCUMENT_STATUS.ARCHIVED].includes(document.status)) {
        return false;
    }

    if (!isValidDate(document.publishedAt) || !isValidDate(document.effectiveAt)) {
        throw new Error('El documento legal contiene fechas inválidas.');
    }

    if (document.effectiveAt < document.publishedAt) {
        throw new Error('La vigencia documental es anterior a su publicación.');
    }

    if (document.status === LEGAL_DOCUMENT_STATUS.ARCHIVED) {
        if (!isValidDate(document.archivedAt) || document.archivedAt < document.publishedAt) {
            throw new Error('El documento legal contiene una fecha de archivado inválida.');
        }

        if (document.archivedAt <= document.effectiveAt) return false;
    }

    return document.publishedAt <= referenceDate && document.effectiveAt <= referenceDate;
};

// Compare document precedence
export const compareDocumentPrecedence = (first, second) => {
    const effectiveDifference = first.effectiveAt.getTime() - second.effectiveAt.getTime();
    if (effectiveDifference !== 0) return effectiveDifference;

    const publicationDifference = first.publishedAt.getTime() - second.publishedAt.getTime();
    if (publicationDifference !== 0) return publicationDifference;

    const firstId = first._id.toString();
    const secondId = second._id.toString();

    return firstId > secondId ? 1 : firstId < secondId ? -1 : 0;
};

// Select the latest effective version of each document type
export const selectLatestEffectiveDocuments = (documents, referenceDate = new Date()) => {
    if (!Array.isArray(documents)) {
        throw new TypeError('Los documentos legales deben proporcionarse en un array.');
    }

    if (!isValidDate(referenceDate)) {
        throw new TypeError('La fecha de referencia no es válida.');
    }

    const selectedDocuments = new Map();

    for (const document of documents) {
        if (!hasEnteredIntoEffect(document, referenceDate)) continue;

        const currentDocument = selectedDocuments.get(document.type);

        if (!currentDocument || compareDocumentPrecedence(document, currentDocument) > 0) {
            selectedDocuments.set(document.type, document);
        }
    }

    return [...selectedDocuments.values()];
};

// Select currently available legal documents
export const selectEffectiveLegalDocuments = (documents, referenceDate = new Date()) => {
    return selectLatestEffectiveDocuments(documents, referenceDate)
        .filter(document => document.status === LEGAL_DOCUMENT_STATUS.PUBLISHED);
};