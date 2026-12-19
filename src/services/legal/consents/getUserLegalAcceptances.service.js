import mongoose from 'mongoose';
import { userRepository } from '../../../repositories/user/user.repository.js';
import { userConsentRepository } from '../../../repositories/legal/userConsent.repository.js';
import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { validateUserLegalAcceptancesQuery } from '../../../validators/legal/validateUserLegalAcceptancesQuery.js';
import { ERROR_DICTIONARY } from '../../../errors/error.dictionary.js';
import { createError } from '../../../errors/createError.js';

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

// Build document metadata index
const buildDocumentIndex = (documents) => {
    return new Map(
        documents.map(document => [
            document._id.toString(),
            document
        ])
    );
};

// Build acceptance response
const buildAcceptanceResponse = (consent, documentIndex) => {
    const documentId = consent.document.toString();
    const document = documentIndex.get(documentId);

    return {
        _id: consent._id.toString(),
        documentId,
        acceptedAt: consent.acceptedAt,
        context: consent.context,
        language: consent.language,
        document: document
            ? {
                type: document.type,
                version: document.version,
                currentStatus: document.status
            }
            : null
    };
};

// Retrieve user legal acceptance history
export const getUserLegalAcceptancesService = async (
    userId,
    query = {},
    { session } = {}
) => {
    // Validate input
    const normalizedUserId = normalizeUserId(userId);
    const { pagination } = validateUserLegalAcceptancesQuery(query);
    const { page, limit } = pagination;

    const options = session ? { session } : {};

    // Verify user existence
    const user = await userRepository.findById(normalizedUserId, options);

    if (!user) {
        throw createError(ERROR_DICTIONARY.USER_NOT_FOUND);
    }

    // Retrieve acceptance history
    const consents = await userConsentRepository.findByUser(
        normalizedUserId, pagination, options
    );

    // Count user acceptances
    const total = await userConsentRepository.countByUser(
        normalizedUserId, options
    );

    // Retrieve related legal document metadata
    const documentIds = [...new Set(
        consents.map(consent => consent.document.toString())
    )];

    const documents = await legalDocumentRepository.findMetadataByIds(
        documentIds, options
    );

    const documentIndex = buildDocumentIndex(documents);

    // Build acceptance history
    const acceptances = consents.map(consent =>
        buildAcceptanceResponse(consent, documentIndex)
    );

    // Calculate pagination metadata
    const totalPages = Math.ceil(total / limit);

    return {
        acceptances,
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: totalPages > 0 && page > 1
        }
    };
};