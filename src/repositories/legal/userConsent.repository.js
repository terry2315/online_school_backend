import UserConsent from '../../models/legal/userConsent.model.js';

// ========================================
// USER CONSENT REPOSITORY
// ========================================

export const userConsentRepository = {

    // Registrar una aceptación individual.
    create: async (consentData, options = {}) => {
        const [consent] = await UserConsent.create(
            [consentData],
            options
        );

        return consent;
    },

    // Registrar múltiples aceptaciones.
    createMany: async (consentsData, options = {}) => {
        if (consentsData.length === 0) {
            return [];
        }

        return await UserConsent.insertMany(
            consentsData,
            {
                ...options,
                ordered: true
            }
        );
    },

    // Buscar aceptación por identificador.
    findById: async (id, options = {}) => {
        return await UserConsent.findById(
            id,
            null,
            options
        );
    },

    // Buscar aceptación de un usuario para un documento.
    findByUserAndDocument: async (
        userId,
        documentId,
        options = {}
    ) => {
        return await UserConsent.findOne(
            {
                user: userId,
                document: documentId
            },
            null,
            options
        );
    },

    // Recuperar historial de aceptaciones del usuario.
    findByUser: async (
        userId,
        pagination = {},
        options = {}
    ) => {
        const {
            page = 1,
            limit = 20
        } = pagination;

        const skip = (page - 1) * limit;

        return await UserConsent.find(
            {
                user: userId
            },
            null,
            options
        )
            .sort({
                acceptedAt: -1,
                _id: -1
            })
            .skip(skip)
            .limit(limit);
    },

    // Recuperar aceptaciones de un documento legal.
    findByDocument: async (
        documentId,
        pagination = {},
        options = {}
    ) => {
        const {
            page = 1,
            limit = 20
        } = pagination;

        const skip = (page - 1) * limit;

        return await UserConsent.find(
            {
                document: documentId
            },
            null,
            options
        )
            .sort({
                acceptedAt: -1,
                _id: -1
            })
            .skip(skip)
            .limit(limit);
    },

    // Recuperar aceptaciones de varios documentos.
    findByUserAndDocuments: async (
        userId,
        documentIds,
        options = {}
    ) => {
        if (documentIds.length === 0) {
            return [];
        }

        return await UserConsent.find(
            {
                user: userId,
                document: {
                    $in: documentIds
                }
            },
            null,
            options
        );
    },

    // Comprobar si existe una aceptación específica.
    existsByUserAndDocument: async (
        userId,
        documentId,
        options = {}
    ) => {
        const result = await UserConsent.exists(
            {
                user: userId,
                document: documentId
            }
        ).setOptions(options);

        return Boolean(result);
    },

    // Contabilizar aceptaciones de un usuario.
    countByUser: async (
        userId,
        options = {}
    ) => {
        return await UserConsent.countDocuments(
            {
                user: userId
            },
            options
        );
    },

    // Contabilizar aceptaciones de un documento.
    countByDocument: async (
        documentId,
        options = {}
    ) => {
        return await UserConsent.countDocuments(
            {
                document: documentId
            },
            options
        );
    }

};