import User from '../models/user.model.js';

export const userRepository = {

    create: async (userData, options = {}) => {
        const [user] = await User.create([userData], options);
        return user;
    },

    findByEmail: async (email) => {
        return await User.findOne({ email });
    },

    findById: async (id) => {
        return await User.findById(id);
    },

    findAll: async () => {
        return await User.find();
    }

};