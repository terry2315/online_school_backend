import AuthIdentity from '../../models/auth/authIdentity.model.js';
import { AUTH_PROVIDERS } from '../../constants/auth/authProviders.constants.js';

export const authIdentityRepository = {

    create: async (identityData, options = {}) => {
        const [identity] = await AuthIdentity.create([identityData], options);
        return identity;
    },

    findByProviderUserId: async (provider, providerUserId) => {
        return await AuthIdentity.findOne({
            provider,
            providerUserId
        });
    },

    findLocalByUserId: async (userId) => {
        return await AuthIdentity.findOne({
            user: userId,
            provider: AUTH_PROVIDERS.LOCAL
        }).select('+passwordHash');
    },

    findByUserId: async (userId) => {
        return await AuthIdentity.find({
            user: userId
        });
    }

};