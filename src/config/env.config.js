import 'dotenv/config';

// Validar las variables de entorno.
const validateEnvironment = () => {
    const { PORT, MONGODB_URI, GOOGLE_CLIENT_ID, JWT_SECRET, JWT_EXPIRES_IN, CORS_ORIGINS, CSRF_SECRET } = process.env;

    const requiredVariables = {
        PORT, MONGODB_URI, GOOGLE_CLIENT_ID, JWT_SECRET,
        JWT_EXPIRES_IN, CORS_ORIGINS, CSRF_SECRET
    };

    // 1. Comprobar variables obligatorias.
    for (const [name, value] of Object.entries(requiredVariables)) {
        if (typeof value !== 'string' || !value.trim()) {
            throw new Error(`La variable de entorno ${name} es obligatoria.`);
        }
    }

    // 2. Validar puerto.
    const port = Number(PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('PORT debe ser un número entero entre 1 y 65535.');
    }

    // 3. Validar los orígenes CORS.
    const origins = CORS_ORIGINS.split(',').map(origin => origin.trim());
    if (origins.some(origin => {
        try {
            const url = new URL(origin);
            return !['http:', 'https:'].includes(url.protocol) ||
                url.origin !== origin || origin.includes('*');
        } catch {
            return true;
        }
    })) {
        throw new Error('CORS_ORIGINS debe contener orígenes HTTP/HTTPS válidos separados por comas.');
    }

    // 4. Validar el secreto criptográfico CSRF.
    if (!/^[0-9a-f]{64}$/i.test(CSRF_SECRET)) {
        throw new Error('CSRF_SECRET debe contener exactamente 64 caracteres hexadecimales (32 bytes).');
    }
};

// 5. Ejecutar validación al iniciar.
validateEnvironment();

// 6. Exportar configuración validada.
export const env = Object.freeze({
    PORT: Number(process.env.PORT),
    MONGODB_URI: process.env.MONGODB_URI,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    CORS_ORIGINS: process.env.CORS_ORIGINS,
    CSRF_SECRET: process.env.CSRF_SECRET
});