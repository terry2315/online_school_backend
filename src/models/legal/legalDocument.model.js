import mongoose from 'mongoose';
import { LEGAL_DOCUMENT_TYPES } from '../../constants/legal/legalDocumentTypes.constants.js';
import { LEGAL_DOCUMENT_STATUS } from '../../constants/legal/legalDocumentStatus.constants.js';
import { LEGAL_CONTEXTS } from '../../constants/legal/legalContexts.constants.js';

// Legal translation schema
const LegalTranslationSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        minlength: 3,
        maxlength: 200
    },
    content: {
        type: String,
        required: true,
        trim: true
    }
}, {
    _id: false
});

// Legal document schema
const LegalDocumentSchema = new mongoose.Schema({
    // Document identification
    type: {
        type: String,
        required: true,
        enum: Object.values(LEGAL_DOCUMENT_TYPES)
    },
    version: {
        type: String,
        required: true,
        trim: true,
        match: /^\d+\.\d+\.\d+$/
    },

    // Document status
    status: {
        type: String,
        required: true,
        enum: Object.values(LEGAL_DOCUMENT_STATUS),
        default: LEGAL_DOCUMENT_STATUS.DRAFT
    },

    // Internationalization
    translations: {
        type: Map,
        of: LegalTranslationSchema,
        required: true,
        validate: {
            validator: function (value) {
                if (!(value instanceof Map) || value.size === 0) {
                    return false;
                }

                return [...value.entries()].every(([language, translation]) =>
                    /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(language) &&
                    translation != null
                );
            },
            message: 'El documento debe contener traducciones e idiomas válidos.'
        }
    },
    defaultLanguage: {
        type: String,
        required: true,
        default: 'es',
        trim: true,
        lowercase: true,
        match: /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/,
        validate: {
            validator: function (value) {
                return this.translations instanceof Map &&
                    this.translations.has(value);
            },
            message: 'El idioma principal debe existir entre las traducciones.'
        }
    },

    // Acceptance policies
    requiresAcceptance: {
        type: Boolean,
        required: true,
        default: false
    },
    requiresReacceptance: {
        type: Boolean,
        required: true,
        default: false,
        validate: {
            validator: function (value) {
                return !value || this.requiresAcceptance === true;
            },
            message: 'La reaceptación requiere aceptación obligatoria.'
        }
    },

    // Legal contexts
    applicableContexts: {
        type: [{
            type: String,
            enum: Object.values(LEGAL_CONTEXTS)
        }],
        required: true,
        default: [],
        validate: {
            validator: function (value) {
                if (!Array.isArray(value)) {
                    return false;
                }

                if (new Set(value).size !== value.length) {
                    return false;
                }

                if (this.requiresAcceptance && value.length === 0) {
                    return false;
                }

                return value.every(context =>
                    Object.values(LEGAL_CONTEXTS).includes(context)
                );
            },
            message: 'Los contextos legales no son válidos.'
        }
    },

    // Publication date
    publishedAt: {
        type: Date,
        required: function () {
            return [
                LEGAL_DOCUMENT_STATUS.PUBLISHED,
                LEGAL_DOCUMENT_STATUS.ARCHIVED
            ].includes(this.status);
        },
        validate: {
            validator: function (value) {
                if (value == null) return true;

                return [
                    LEGAL_DOCUMENT_STATUS.PUBLISHED,
                    LEGAL_DOCUMENT_STATUS.ARCHIVED
                ].includes(this.status);
            },
            message: 'Un documento en borrador no puede tener fecha de publicación.'
        }
    },

    // Effective date
    effectiveAt: {
        type: Date,
        required: function () {
            return [
                LEGAL_DOCUMENT_STATUS.PUBLISHED,
                LEGAL_DOCUMENT_STATUS.ARCHIVED
            ].includes(this.status);
        },
        validate: {
            validator: function (value) {
                if (value == null) return true;

                if (!(value instanceof Date)) {
                    return false;
                }

                if (Number.isNaN(value.getTime())) {
                    return false;
                }

                if (this.publishedAt && value < this.publishedAt) {
                    return false;
                }

                return true;
            },
            message: 'La fecha de vigencia no puede ser anterior a la publicación.'
        }
    },

    // Archive date
    archivedAt: {
        type: Date,
        required: function () {
            return this.status === LEGAL_DOCUMENT_STATUS.ARCHIVED;
        },
        validate: {
            validator: function (value) {
                if (value == null) return true;

                if (this.status !== LEGAL_DOCUMENT_STATUS.ARCHIVED) {
                    return false;
                }

                if (this.publishedAt && value < this.publishedAt) {
                    return false;
                }

                return true;
            },
            message: 'La fecha de archivado no es válida.'
        }
    }
}, {
    timestamps: true,
    versionKey: 'revision',
    optimisticConcurrency: true
});

// Unique document version index
LegalDocumentSchema.index({ type: 1, version: 1 }, { unique: true });

// Document availability index
LegalDocumentSchema.index({ type: 1, status: 1, effectiveAt: -1 });

// Legal context index
LegalDocumentSchema.index({ applicableContexts: 1, status: 1, effectiveAt: -1 });

// Model
export default mongoose.model('LegalDocument', LegalDocumentSchema, 'legal_documents');