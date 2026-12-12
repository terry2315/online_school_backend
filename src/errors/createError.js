export const createError = ({ code, message, statusCode, details = null }) => {

    if (
        typeof code !== 'string' ||
        typeof message !== 'string' ||
        !Number.isInteger(statusCode) ||
        statusCode < 400 ||
        statusCode > 500
    ) {
        throw new TypeError('La definicion del error operacional no es valida.');
    }

    const error = new Error(message);

    error.name = 'AppError';
    error.code = code;
    error.statusCode = statusCode;
    error.details = details;
    error.isOperational = true;

    Error.captureStackTrace?.(error, createError);

    return error;

};