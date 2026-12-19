import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.config.js';

// Verificar la firma y vinculación del token CSRF.
export const verifyCsrfToken = (token, sessionId) => {
    // 1. Validar argumentos.
    if (typeof token !== 'string' || typeof sessionId !== 'string' || !sessionId.trim()) return false;

    // 2. Validar estructura del token.
    const [nonce, signature, extra] = token.split('.');
    if (extra !== undefined || !/^[0-9a-f]{64}$/.test(nonce ?? '') || !/^[0-9a-f]{64}$/.test(signature ?? '')) {
        return false;
    }

    // 3. Reconstruir el mensaje original.
    const message = `${sessionId.length}:${sessionId}:${nonce}`;

    // 4. Calcular la firma esperada.
    const expectedSignature = createHmac('sha256', Buffer.from(env.CSRF_SECRET, 'hex'))
        .update(message)
        .digest('hex');

    // 5. Comparar las firmas de forma segura.
    const receivedBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    return timingSafeEqual(receivedBuffer, expectedBuffer);
};