import express from 'express';
import cors from 'cors';
import { corsOptions } from './config/cors.config.js';
import path from 'node:path';
import cookieParser from 'cookie-parser';

import authRouter from './routes/auth/auth.router.js';

import { notFoundHandler } from './middlewares/notFoundHandler.middleware.js';
import { errorHandler } from './middlewares/errorHandler.middleware.js';

const app = express();

// 1. Configurar CORS.
app.use(cors(corsOptions));

// 2. Procesar JSON.
app.use(express.json({ limit: '10kb' }));

// 3. Configuración específica de la página de prueba de Google.
app.use('/google-test.html', (req, res, next) => {
    res.setHeader(
        'Cross-Origin-Opener-Policy',
        'same-origin-allow-popups'
    );

    next();
});

// 4. Servir archivos estáticos.
app.use(express.static(path.join(process.cwd(), 'public')));

app.use(cookieParser());

// 5. Ruta principal.
app.get('/', (req, res) => {
    return res.status(200).json({
        status: 200,
        message: 'Online School'
    });
});

// 6. Rutas de autenticación.
app.use('/api/auth', authRouter);

// 7. Manejo de rutas inexistentes.
app.use(notFoundHandler);

// 8. Manejo centralizado de errores.
app.use(errorHandler);

export default app;