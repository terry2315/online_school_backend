import mongoose from 'mongoose';
import LegalDocument from '../../models/legal/legalDocument.model.js';
import { LEGAL_DOCUMENT_STATUS } from '../../constants/legal/legalDocumentStatus.constants.js';
import { ERROR_DICTIONARY } from '../../errors/error.dictionary.js';
import { createError } from '../../errors/createError.js';

// Authorized draft fields
const ALLOWED_UPDATE_FIELDS = Object.freeze([
    'translations', 'defaultLanguage', 'requiresAcceptance',
    'requiresReacceptance', 'applicableContexts'
]);

// Prepare write options
const prepareWriteOptions = (options = {}) => {
    const { expectedRevision, ...mongooseOptions } = options;

    if (expectedRevision !== undefined && (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0)) {
        throw createError(ERROR_DICTIONARY.INVALID_LEGAL_DOCUMENT_REVISION);
    }

    return { expectedRevision, mongooseOptions };
};

// Create concurrency error
const createConcurrencyError = (id, expectedRevision) => createError({
    ...ERROR_DICTIONARY.LEGAL_DOCUMENT_CONFLICT,
    details: { documentId: id.toString(), expectedRevision }
});

// Retrieve document for protected write
const findDocumentForWrite = async (id, status, expectedRevision, options) => {
    const document = await LegalDocument.findOne({ _id: id, status }, null, options);
    if (!document) return null;

    if (!Number.isSafeInteger(document.revision) || document.revision < 0) {
        throw new Error('El documento legal no contiene una revisión válida.');
    }

    if (expectedRevision !== undefined && document.revision !== expectedRevision) {
        throw createConcurrencyError(id, expectedRevision);
    }

    return document;
};

// Save document with concurrency protection
const saveProtectedDocument = async (document, expectedStatus, options = {}) => {
    const expectedRevision = document.revision;

    await document.validate();
    document.$where = { status: expectedStatus, revision: expectedRevision };

    try {
        return await document.save(options);
    } catch (error) {
        if (error instanceof mongoose.Error.VersionError || error instanceof mongoose.Error.DocumentNotFoundError) {
            throw createConcurrencyError(document._id, expectedRevision);
        }

        throw error;
    }
};

// Legal document repository
export const legalDocumentRepository = {
    // Create document
    create: async (documentData, options = {}) => {
        const [document] = await LegalDocument.create([documentData], options);
        return document;
    },

    // Find individual document
    findById: async (id, options = {}) => {
        return await LegalDocument.findById(id, null, options);
    },

    // Retrieve metadata for multiple legal documents
    findMetadataByIds: async (documentIds, options = {}) => {
        if (documentIds.length === 0) return [];

        return await LegalDocument.find(
            { _id: { $in: documentIds } },
            '_id type version status',
            options
        ).lean();
    },

    // Find specific legal version
    findByTypeAndVersion: async (type, version, options = {}) => {
        return await LegalDocument.findOne({ type, version }, null, options);
    },

    // Find document history by type
    findByType: async (type, options = {}) => {
        return await LegalDocument.find({ type }, null, options)
            .sort({ createdAt: -1, _id: -1 });
    },

    // Find paginated documents
    findAll: async (filters = {}, pagination = {}, options = {}) => {
        const { page = 1, limit = 20 } = pagination;
        const skip = (page - 1) * limit;

        return await LegalDocument.find(filters, null, options)
            .sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit);
    },

    // Count documents
    countDocuments: async (filters = {}, options = {}) => {
        return await LegalDocument.countDocuments(filters, options);
    },

    // Find published candidates by type
    findEffectiveCandidatesByType: async (type, date = new Date(), options = {}) => {
        return await LegalDocument.find({
            type,
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            publishedAt: { $lte: date },
            effectiveAt: { $lte: date }
        }, null, options).sort({ effectiveAt: -1, publishedAt: -1, _id: -1 });
    },

    // Find published candidates by context
    findEffectiveCandidatesByContext: async (context, date = new Date(), options = {}) => {
        return await LegalDocument.find({
            status: LEGAL_DOCUMENT_STATUS.PUBLISHED,
            applicableContexts: context,
            publishedAt: { $lte: date },
            effectiveAt: { $lte: date }
        }, null, options).sort({ effectiveAt: -1, publishedAt: -1, _id: -1 });
    },

    // Find candidates for global effectiveness resolution
    findEffectivenessCandidates: async (options = {}) => {
        return await LegalDocument.find({
            status: {
                $in: [
                    LEGAL_DOCUMENT_STATUS.PUBLISHED,
                    LEGAL_DOCUMENT_STATUS.ARCHIVED
                ]
            }
        }, null, options);
    },

    // Update draft document
    updateDraft: async (id, updateData, options = {}) => {
        const { expectedRevision, mongooseOptions } = prepareWriteOptions(options);
        const document = await findDocumentForWrite(id, LEGAL_DOCUMENT_STATUS.DRAFT, expectedRevision, mongooseOptions);

        if (!document) return null;

        for (const field of ALLOWED_UPDATE_FIELDS) {
            if (Object.hasOwn(updateData, field)) document.set(field, updateData[field]);
        }

        return await saveProtectedDocument(document, LEGAL_DOCUMENT_STATUS.DRAFT, mongooseOptions);
    },

    // Publish draft document
    publish: async (id, { publishedAt, effectiveAt }, options = {}) => {
        const { expectedRevision, mongooseOptions } = prepareWriteOptions(options);
        const document = await findDocumentForWrite(id, LEGAL_DOCUMENT_STATUS.DRAFT, expectedRevision, mongooseOptions);

        if (!document) return null;

        document.status = LEGAL_DOCUMENT_STATUS.PUBLISHED;
        document.publishedAt = publishedAt;
        document.effectiveAt = effectiveAt;

        return await saveProtectedDocument(document, LEGAL_DOCUMENT_STATUS.DRAFT, mongooseOptions);
    },

    // Archive published document
    archive: async (id, archivedAt, options = {}) => {
        const { expectedRevision, mongooseOptions } = prepareWriteOptions(options);
        const document = await findDocumentForWrite(id, LEGAL_DOCUMENT_STATUS.PUBLISHED, expectedRevision, mongooseOptions);

        if (!document) return null;

        document.status = LEGAL_DOCUMENT_STATUS.ARCHIVED;
        document.archivedAt = archivedAt;

        return await saveProtectedDocument(document, LEGAL_DOCUMENT_STATUS.PUBLISHED, mongooseOptions);
    }
};