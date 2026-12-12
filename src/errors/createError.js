/**
 * ============================================================
 * ONLINE SCHOOL - CREATE ERROR
 * ============================================================
 *
 * Construye errores operacionales controlados.
 *
 * Un error operacional representa una situación esperada:
 *
 * - Datos inválidos.
 * - Credenciales incorrectas.
 * - Usuario inexistente.
 * - Acceso no autorizado.
 * - Conflictos de registro.
 *
 * Los errores inesperados de programación no deben
 * convertirse automáticamente en errores operacionales.
 * ============================================================
 */

export const createError = ({
    code,
    message,
    statusCode,
    details = null
}) => {

    // 1. Validar definición del error.
    if (
        typeof code !== 'string' ||
        code.trim() === '' ||

        typeof message !== 'string' ||
        message.trim() === '' ||

        !Number.isInteger(statusCode) ||
        statusCode < 400 ||
        statusCode > 599
    ) {
        throw new TypeError(
            'La definición del error operacional no es válida.'
        );
    }

    // 2. Crear instancia estándar de Error.
    const error = new Error(message);

    // 3. Identificar el error.
    error.name = 'AppError';

    // 4. Incorporar información de la aplicación.
    error.code = code;
    error.statusCode = statusCode;
    error.details = details;

    // 5. Marcar como error operacional.
    error.isOperational = true;

    // 6. Mejorar la trazabilidad del error.
    Error.captureStackTrace?.(
        error,
        createError
    );

    // 7. Devolver el error construido.
    return error;
};