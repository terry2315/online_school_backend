import mongoose from 'mongoose';
import { env } from './env.config.js';

export const connectDB = async () => {
    try {
        await mongoose.connect(env.MONGODB_URI);
        console.log('Conectado exitosamente a MongoDB');
    } catch (error) {
        console.error(`Error de conexión a MongoDB: ${error.message}`);
        throw error;
    }
};