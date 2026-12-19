import { randomBytes, createHmac } from 'node:crypto';
import { env } from '../../config/env.config.js';

// Generar un token CSRF vinculado a una sesión JWT.
export const generateCsrfToken = (sessionId) => {
    if (typeof sessionId !== 'string' || !sessionId.trim()) {
        throw new TypeError('El identificador de sesión es obligatorio.');
    }

    // 1. Generar 32 bytes aleatorios.
    const nonce = randomBytes(32).toString('hex');

    // 2. Construir el mensaje que será firmado.
    const message = `${sessionId.length}:${sessionId}:${nonce}`;

    // 3. Generar firma HMAC-SHA256.
    const signature = createHmac('sha256', Buffer.from(env.CSRF_SECRET, 'hex'))
        .update(message)
        .digest('hex');

    // 4. Devolver nonce y firma.
    return `${nonce}.${signature}`;
};