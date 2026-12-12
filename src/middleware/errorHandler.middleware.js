import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

/**
 * ============================================================
 * ONLINE SCHOOL - ERROR HANDLER
 * ============================================================
 *
 * Middleware global de manejo de errores.
 *
 * Responsabilidades:
 *
 * 1. Identificar errores operacionales.
 * 2. Construir respuestas HTTP consistentes.
 * 3. Incluir errores de campos cuando existan.
 * 4. Registrar errores inesperados.
 * 5. Evitar exponer información interna del servidor.
 * ============================================================
 */

export const errorHandler = (error, req, res, next) => {

    // 1. Evitar responder dos veces si ya se enviaron headers.
    if (res.headersSent) {
        return next(error);
    }

    // 2. Verificar que sea un error operacional válido.
    const isOperationalError =
        error?.isOperational === true &&
        typeof error.code === 'string' &&
        typeof error.message === 'string' &&
        Number.isInteger(error.statusCode) &&
        error.statusCode >= 400 &&
        error.statusCode <= 599;

    // 3. Manejar errores operacionales.
    if (isOperationalError) {

        return res.status(error.statusCode).json({

            status: 'error',

            code: error.code,

            message: error.message,

            // Incluir details solo cuando exista.
            ...(error.details != null && {
                details: error.details
            })

        });
    }

    // 4. Registrar errores inesperados.
    console.error('Error inesperado:', error);

    // 5. Responder sin exponer información sensible.
    return res
        .status(
            ERROR_DICTIONARY.INTERNAL_SERVER_ERROR.statusCode
        )
        .json({

            status: 'error',

            code: ERROR_DICTIONARY.INTERNAL_SERVER_ERROR.code,

            message: ERROR_DICTIONARY.INTERNAL_SERVER_ERROR.message

        });
};