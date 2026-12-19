import { legalDocumentRepository } from '../../../repositories/legal/legalDocument.repository.js';
import { validateLegalDocumentQuery } from '../../../validators/legal/validateLegalDocumentQuery.js';

export const getLegalDocumentsService = async (query = {}) => {
    // Validate and normalize query
    const { filters, pagination } = validateLegalDocumentQuery(query);
    const { page, limit } = pagination;

    // Retrieve documents and count matches
    const [documents, total] = await Promise.all([
        legalDocumentRepository.findAll(filters, pagination),
        legalDocumentRepository.countDocuments(filters)
    ]);

    // Calculate pagination metadata
    const totalPages = Math.ceil(total / limit);

    // Build response
    return {
        documents,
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