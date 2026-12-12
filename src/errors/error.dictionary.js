/**
 * ============================================================
 * ONLINE SCHOOL - ERROR DICTIONARY
 * ============================================================
 *
 * Diccionario centralizado de errores de la aplicación.
 *
 * Cada error contiene:
 *
 * code:
 *   Identificador estable del error.
 *   El frontend puede utilizarlo para traducir mensajes.
 *
 * statusCode:
 *   Código HTTP correspondiente al error.
 *
 * message:
 *   Mensaje predeterminado en español.
 *
 * IMPORTANTE:
 *
 * No cambiar los códigos sin actualizar también los
 * servicios, validadores, pruebas y frontend.
 *
 * Los mensajes pueden modificarse sin afectar los códigos.
 * ============================================================
 */

export const ERROR_DICTIONARY = Object.freeze({

    // ========================================================
    // 1. ERRORES GENERALES
    // ========================================================

    INVALID_DATA: {
        code: 'INVALID_DATA',
        statusCode: 400,
        message: 'Los datos proporcionados son inválidos.'
    },

    INVALID_ID: {
        code: 'INVALID_ID',
        statusCode: 400,
        message: 'El identificador proporcionado es inválido.'
    },

    REQUIRED_FIELD: {
        code: 'REQUIRED_FIELD',
        statusCode: 400,
        message: 'El campo es obligatorio.'
    },

    ROUTE_NOT_FOUND: {
        code: 'ROUTE_NOT_FOUND',
        statusCode: 404,
        message: 'Ruta no encontrada.'
    },

    INTERNAL_SERVER_ERROR: {
        code: 'INTERNAL_SERVER_ERROR',
        statusCode: 500,
        message: 'Ha ocurrido un error interno en el servidor. Inténtalo de nuevo más tarde.'
    },

    // ========================================================
    // 2. USUARIOS
    // ========================================================

    USER_NOT_FOUND: {
        code: 'USER_NOT_FOUND',
        statusCode: 404,
        message: 'Usuario no encontrado.'
    },

    USER_ALREADY_EXISTS: {
        code: 'USER_ALREADY_EXISTS',
        statusCode: 409,
        message: 'El usuario ya existe.'
    },

    INVALID_USER_DATA: {
        code: 'INVALID_USER_DATA',
        statusCode: 400,
        message: 'Los datos proporcionados para registrar el usuario no son válidos.'
    },

    INVALID_FIRST_NAME: {
        code: 'INVALID_FIRST_NAME',
        statusCode: 400,
        message: 'El nombre debe contener entre 2 y 50 caracteres y solo puede incluir letras y separadores válidos.'
    },

    INVALID_LAST_NAME: {
        code: 'INVALID_LAST_NAME',
        statusCode: 400,
        message: 'El apellido debe contener entre 2 y 50 caracteres y solo puede incluir letras y separadores válidos.'
    },

    INVALID_EMAIL: {
        code: 'INVALID_EMAIL',
        statusCode: 400,
        message: 'El correo electrónico debe tener un formato válido.'
    },

    INVALID_PHONE: {
        code: 'INVALID_PHONE',
        statusCode: 400,
        message: 'El teléfono debe tener un formato internacional válido, comenzar con + y contener entre 7 y 15 dígitos.'
    },

    INVALID_COUNTRY: {
        code: 'INVALID_COUNTRY',
        statusCode: 400,
        message: 'Selecciona un país válido de la lista de países y territorios disponibles.'
    },

    // ========================================================
    // 3. FECHA DE NACIMIENTO Y EDAD
    // ========================================================

    BIRTH_DATE_REQUIRED: {
        code: 'BIRTH_DATE_REQUIRED',
        statusCode: 400,
        message: 'La fecha de nacimiento es obligatoria.'
    },

    INVALID_BIRTH_DATE_TYPE: {
        code: 'INVALID_BIRTH_DATE_TYPE',
        statusCode: 400,
        message: 'El tipo de dato de la fecha de nacimiento no es válido.'
    },

    INVALID_BIRTH_DATE: {
        code: 'INVALID_BIRTH_DATE',
        statusCode: 400,
        message: 'La fecha de nacimiento no es válida.'
    },

    INVALID_DATE_FORMAT: {
        code: 'INVALID_DATE_FORMAT',
        statusCode: 400,
        message: 'La fecha debe tener el formato YYYY-MM-DD.'
    },

    INVALID_AGE: {
        code: 'INVALID_AGE',
        statusCode: 400,
        message: 'Debes tener entre 18 y 120 años para registrarte.'
    },

    INVALID_REFERENCE_DATE: {
        code: 'INVALID_REFERENCE_DATE',
        statusCode: 500,
        message: 'La fecha actual no es válida.'
    },

    // ========================================================
    // 4. CONTRASEÑAS
    // ========================================================

    REQUIRED_PASSWORD: {
        code: 'REQUIRED_PASSWORD',
        statusCode: 400,
        message: 'La contraseña es obligatoria.'
    },

    INVALID_PASSWORD_TYPE: {
        code: 'INVALID_PASSWORD_TYPE',
        statusCode: 400,
        message: 'La contraseña debe ser una cadena de texto.'
    },

    PASSWORD_TOO_SHORT: {
        code: 'PASSWORD_TOO_SHORT',
        statusCode: 400,
        message: 'La contraseña debe contener al menos 8 caracteres.'
    },

    PASSWORD_TOO_LONG: {
        code: 'PASSWORD_TOO_LONG',
        statusCode: 400,
        message: 'La contraseña no puede superar los 64 caracteres.'
    },

    PASSWORD_TOO_MANY_BYTES: {
        code: 'PASSWORD_TOO_MANY_BYTES',
        statusCode: 400,
        message: 'La contraseña supera el tamaño máximo permitido de 72 bytes.'
    },

    PASSWORD_REQUIRES_LETTER: {
        code: 'PASSWORD_REQUIRES_LETTER',
        statusCode: 400,
        message: 'La contraseña debe contener al menos una letra.'
    },

    INVALID_PASSWORD: {
        code: 'INVALID_PASSWORD',
        statusCode: 400,
        message: 'La contraseña no cumple con los requisitos de seguridad.'
    },

    PASSWORD_HASH_ERROR: {
        code: 'PASSWORD_HASH_ERROR',
        statusCode: 500,
        message: 'No fue posible procesar las credenciales.'
    },

    // ========================================================
    // 5. AUTENTICACIÓN LOCAL
    // ========================================================

    INVALID_LOGIN_DATA: {
        code: 'INVALID_LOGIN_DATA',
        statusCode: 400,
        message: 'Los datos proporcionados para iniciar sesión no son válidos.'
    },

    INVALID_CREDENTIALS: {
        code: 'INVALID_CREDENTIALS',
        statusCode: 401,
        message: 'Correo electrónico o contraseña incorrectos.'
    },

    ACCOUNT_DISABLED: {
        code: 'ACCOUNT_DISABLED',
        statusCode: 403,
        message: 'La cuenta se encuentra desactivada.'
    },

    UNAUTHORIZED: {
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'No se pudo autenticar al usuario.'
    },

    // ========================================================
    // 6. JWT Y PROTECCIÓN DE RUTAS
    // ========================================================

    MISSING_AUTH_TOKEN: {
        code: 'MISSING_AUTH_TOKEN',
        statusCode: 401,
        message: 'Debes iniciar sesión para acceder a este recurso.'
    },

    INVALID_AUTH_TOKEN: {
        code: 'INVALID_AUTH_TOKEN',
        statusCode: 401,
        message: 'El token de autenticación es inválido o ha expirado.'
    },

    // ========================================================
    // 7. GOOGLE AUTHENTICATION
    // ========================================================

    INVALID_GOOGLE_TOKEN: {
        code: 'INVALID_GOOGLE_TOKEN',
        statusCode: 401,
        message: 'La autenticación con Google no es válida o ha expirado.'
    },

    GOOGLE_ACCOUNT_NOT_LINKED: {
        code: 'GOOGLE_ACCOUNT_NOT_LINKED',
        statusCode: 409,
        message: 'Esta cuenta de Google todavía no está vinculada. Inicia sesión con tu método habitual para vincularla.'
    },

    GOOGLE_ALREADY_LINKED: {
        code: 'GOOGLE_ALREADY_LINKED',
        statusCode: 409,
        message: 'Esta cuenta ya tiene una identidad Google vinculada.'
    },

    GOOGLE_IDENTITY_CONFLICT: {
        code: 'GOOGLE_IDENTITY_CONFLICT',
        statusCode: 409,
        message: 'No es posible vincular esta identidad Google.'
    },

    INVALID_LINK_DATA: {
        code: 'INVALID_LINK_DATA',
        statusCode: 400,
        message: 'Los datos proporcionados para vincular Google no son válidos.'
    },

    REAUTHENTICATION_REQUIRED: {
        code: 'REAUTHENTICATION_REQUIRED',
        statusCode: 403,
        message: 'Debes confirmar tu identidad antes de vincular Google.'
    },

    // ========================================================
    // 8. REGISTRO MEDIANTE GOOGLE
    // ========================================================

    INVALID_GOOGLE_REGISTRATION_DATA: {
        code: 'INVALID_GOOGLE_REGISTRATION_DATA',
        statusCode: 400,
        message: 'Los datos proporcionados para el registro con Google no son válidos.'
    },

    GOOGLE_EMAIL_NOT_VERIFIED: {
        code: 'GOOGLE_EMAIL_NOT_VERIFIED',
        statusCode: 403,
        message: 'El correo electrónico de Google debe estar verificado para completar el registro.'
    },

    GOOGLE_ACCOUNT_ALREADY_EXISTS: {
        code: 'GOOGLE_ACCOUNT_ALREADY_EXISTS',
        statusCode: 409,
        message: 'Esta cuenta de Google ya está registrada. Inicia sesión.'
    }

});