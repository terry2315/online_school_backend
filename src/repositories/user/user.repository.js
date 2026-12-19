import User from '../../models/user/user.model.js';

export const userRepository = {

    create: async (userData, options = {}) => {
        const [user] = await User.create([userData], options);
        return user;
    },

    findByEmail: async (email, options = {}) => {
        return await User.findOne({ email }).setOptions(options);
    },

    findById: async (id, options = {}) => {
        return await User.findById(id).setOptions(options);
    },

    findAll: async (options = {}) => {
        return await User.find().setOptions(options);
    }

};