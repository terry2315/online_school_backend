import { ERROR_DICTIONARY } from '../errors/error.dictionary.js';

export const errorHandler = (error, req, res, next) => {

    // 1. Manejar errores operacionales.
    if (error.isOperational) {
        return res.status(error.statusCode).json({
            status: 'error',
            code: error.code,
            message: error.message,

            ...(error.details != null && {
                details: error.details
            })
        });
    }

    // 2. Registrar errores inesperados para facilitar su diagnóstico.
    console.error('Error inesperado:', error);

    // 3. Manejar errores internos del servidor.
    return res
        .status(ERROR_DICTIONARY.INTERNAL_SERVER_ERROR.statusCode)
        .json({
            status: 'error',
            code: ERROR_DICTIONARY.INTERNAL_SERVER_ERROR.code,
            message: ERROR_DICTIONARY.INTERNAL_SERVER_ERROR.message
        });
};