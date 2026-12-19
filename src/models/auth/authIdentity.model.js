import mongoose from "mongoose";
import { AUTH_PROVIDERS } from '../../constants/auth/authProviders.constants.js';

const AuthIdentity = new mongoose.Schema(

    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            immutable: true
        },

        provider: {
            type: String,
            enum: Object.values(AUTH_PROVIDERS),
            required: true,
            immutable: true
        },


        providerUserId: {
            type: String,
            trim: true,
            required: function () {
                return this.provider === AUTH_PROVIDERS.GOOGLE;
            },
            validate: {
                validator: function (value) {
                    if (this.provider === AUTH_PROVIDERS.LOCAL) return value == null;
                    return (typeof value === 'string' && value.length > 0);
                },
                message: 'El identificador externo no corresponde con el proveedor.'
            },
            select: false
        },

        passwordHash: {
            type: String,
            required: function () {
                return this.provider === AUTH_PROVIDERS.LOCAL;
            },
            validate: {
                validator: function (value) {
                    if (this.provider === AUTH_PROVIDERS.GOOGLE) return value == null;
                    return (typeof value === 'string' && value.length > 0);
                },
                message: 'La contraseña no corresponde al proveedor de autenticacion.'
            },
            select: false
        }
    },

    {
        timestamps: true,
        versionKey: false
    }

);


// Una identidad externa no puede pertenecer simultaneamente a dos usuarios.

AuthIdentity.index(
    { provider: 1, providerUserId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            providerUserId: { $type: 'string' }
        }
    }
);

// Impide registrar más de una identidad del mismo proveedor para un usuario.

AuthIdentity.index(
    { user: 1, provider: 1 },
    { unique: true }
);

// Evita exponer credenciales en respuestas JSON.

AuthIdentity.set('toJSON', {

    transform: (doc, ret) => {
        delete ret.passwordHash;
        delete ret.providerUserId;
        delete ret.__v;
        return ret;
    }
});

export default mongoose.model('AuthIdentity', AuthIdentity, 'auth_identities');
