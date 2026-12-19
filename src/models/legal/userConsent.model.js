import mongoose from 'mongoose';
import { LEGAL_CONTEXTS } from '../../constants/legal/legalContexts.constants.js';

// ========================================
// USER CONSENT SCHEMA
// ========================================

const UserConsentSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            immutable: true
        },

        document: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'LegalDocument',
            required: true,
            immutable: true
        },

        acceptedAt: {
            type: Date,
            required: true,
            default: Date.now,
            immutable: true
        },

        context: {
            type: String,
            required: true,
            enum: Object.values(LEGAL_CONTEXTS),
            immutable: true
        },

        language: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            match: /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/,
            immutable: true
        }
    },
    {
        timestamps: false,
        versionKey: false
    }
);

// ========================================
// INDEXES
// ========================================

UserConsentSchema.index(
    {
        user: 1,
        document: 1
    },
    {
        unique: true
    }
);

UserConsentSchema.index({
    user: 1,
    acceptedAt: -1
});

UserConsentSchema.index({
    document: 1,
    acceptedAt: -1
});

// ========================================
// MODEL
// ========================================

export default mongoose.model('UserConsent', UserConsentSchema, 'user_consents');