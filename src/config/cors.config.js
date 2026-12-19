import { env } from './env.config.js';

// Orígenes autorizados para acceder al backend.
const allowedOrigins = new Set(
    env.CORS_ORIGINS.split(',')
        .map(origin => origin.trim())
        .filter(Boolean)
);

export const corsOptions = {
    origin: (origin, callback) => {
        // Permitir clientes sin Origin, como Postman.
        if (!origin) return callback(null, true);

        // Autorizar únicamente los orígenes configurados.
        if (allowedOrigins.has(origin)) return callback(null, true);

        // Rechazar autorización CORS para orígenes desconocidos.
        return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    credentials: true,
    optionsSuccessStatus: 204
};