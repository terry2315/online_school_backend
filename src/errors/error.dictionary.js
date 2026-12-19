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
    },

    CSRF_ORIGIN_FORBIDDEN: {
        code: 'CSRF_ORIGIN_FORBIDDEN',
        statusCode: 403,
        message: 'El origen de la solicitud no está autorizado.'
    },

    CSRF_TOKEN_MISSING: {
        code: 'CSRF_TOKEN_MISSING',
        statusCode: 403,
        message: 'Debes proporcionar un token CSRF para realizar esta operación.'
    },
    CSRF_TOKEN_INVALID: {
        code: 'CSRF_TOKEN_INVALID',
        statusCode: 403,
        message: 'El token CSRF es inválido o no corresponde a la sesión actual.'
    },

    COOKIE_AUTH_REQUIRED: {
        code: 'COOKIE_AUTH_REQUIRED',
        statusCode: 403,
        message: 'Esta operación requiere una sesión autenticada mediante cookie.'
    },

    // ========================================================
    // 9. DOCUMENTOS LEGALES Y CONSENTIMIENTO
    // ========================================================

    TERMS_ACCEPTANCE_REQUIRED: {
        code: 'TERMS_ACCEPTANCE_REQUIRED',
        statusCode: 400,
        message: 'Debes aceptar los términos y condiciones.'
    },

    INVALID_TERMS_ACCEPTANCE: {
        code: 'INVALID_TERMS_ACCEPTANCE',
        statusCode: 400,
        message: 'El valor de aceptación de los términos no es válido.'
    },

    TERMS_VERSION_REQUIRED: {
        code: 'TERMS_VERSION_REQUIRED',
        statusCode: 400,
        message: 'Debes proporcionar la versión de los términos aceptados.'
    },

    TERMS_VERSION_OUTDATED: {
        code: 'TERMS_VERSION_OUTDATED',
        statusCode: 409,
        message: 'Los términos y condiciones han sido actualizados.'
    },

    INVALID_LEGAL_DOCUMENT_DATA: {
        code: 'INVALID_LEGAL_DOCUMENT_DATA',
        statusCode: 400,
        message: 'Los datos del documento legal no son válidos.'
    },

    INVALID_LEGAL_DOCUMENT_TYPE: {
        code: 'INVALID_LEGAL_DOCUMENT_TYPE',
        statusCode: 400,
        message: 'El tipo de documento legal no es válido.'
    },

    INVALID_LEGAL_DOCUMENT_STATUS: {
        code: 'INVALID_LEGAL_DOCUMENT_STATUS',
        statusCode: 400,
        message: 'El estado del documento legal no es válido.'
    },

    INVALID_LEGAL_CONTEXT: {
        code: 'INVALID_LEGAL_CONTEXT',
        statusCode: 400,
        message: 'El contexto legal no es válido.'
    },

    INVALID_LEGAL_DOCUMENT_LANGUAGE: {
        code: 'INVALID_LEGAL_DOCUMENT_LANGUAGE',
        statusCode: 400,
        message: 'El idioma del documento legal no está disponible.'
    },

    LEGAL_DOCUMENT_NOT_FOUND: {
        code: 'LEGAL_DOCUMENT_NOT_FOUND',
        statusCode: 404,
        message: 'El documento legal solicitado no existe.'
    },

    LEGAL_DOCUMENT_NOT_AVAILABLE: {
        code: 'LEGAL_DOCUMENT_NOT_AVAILABLE',
        statusCode: 503,
        message: 'El documento legal no está disponible temporalmente.'
    },

    // ========================================================
    // 10. VERSIONADO DE DOCUMENTOS LEGALES
    // ========================================================

    INVALID_LEGAL_DOCUMENT_VERSION: {
        code: 'INVALID_LEGAL_DOCUMENT_VERSION',
        statusCode: 400,
        message: 'La versión del documento legal no es válida.'
    },

    LEGAL_DOCUMENT_VERSION_ALREADY_EXISTS: {
        code: 'LEGAL_DOCUMENT_VERSION_ALREADY_EXISTS',
        statusCode: 409,
        message: 'Esta versión del documento legal ya existe.'
    },

    LEGAL_DOCUMENT_VERSION_OUTDATED: {
        code: 'LEGAL_DOCUMENT_VERSION_OUTDATED',
        statusCode: 409,
        message: 'El documento legal ha sido actualizado. Debes revisar la nueva versión.'
    },

    // ========================================================
    // 11. PUBLICACIÓN DE DOCUMENTOS LEGALES
    // ========================================================

    INVALID_LEGAL_DOCUMENT_TRANSITION: {
        code: 'INVALID_LEGAL_DOCUMENT_TRANSITION',
        statusCode: 409,
        message: 'La transición de estado del documento legal no está permitida.'
    },

    LEGAL_DOCUMENT_IMMUTABLE: {
        code: 'LEGAL_DOCUMENT_IMMUTABLE',
        statusCode: 409,
        message: 'El contenido de un documento legal publicado no puede modificarse.'
    },

    INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE: {
        code: 'INVALID_LEGAL_DOCUMENT_EFFECTIVE_DATE',
        statusCode: 400,
        message: 'La fecha de entrada en vigor del documento legal no es válida.'
    },

    // ========================================================
    // 12. ACEPTACIONES DE DOCUMENTOS LEGALES
    // ========================================================

    LEGAL_ACCEPTANCE_REQUIRED: {
        code: 'LEGAL_ACCEPTANCE_REQUIRED',
        statusCode: 400,
        message: 'Debes aceptar los documentos legales obligatorios.'
    },

    INVALID_LEGAL_ACCEPTANCE_DATA: {
        code: 'INVALID_LEGAL_ACCEPTANCE_DATA',
        statusCode: 400,
        message: 'Los datos de aceptación del documento legal no son válidos.'
    },

    DUPLICATE_LEGAL_ACCEPTANCE: {
        code: 'DUPLICATE_LEGAL_ACCEPTANCE',
        statusCode: 400,
        message: 'La solicitud contiene aceptaciones duplicadas del mismo documento.'
    },

    LEGAL_ACCEPTANCE_PENDING: {
        code: 'LEGAL_ACCEPTANCE_PENDING',
        statusCode: 403,
        message: 'Debes aceptar los documentos legales requeridos para continuar.'
    },

    INVALID_LEGAL_DOCUMENT_REVISION: {
        code: 'INVALID_LEGAL_DOCUMENT_REVISION',
        statusCode: 400,
        message: 'La revisión del documento legal no es válida.'
    },

    LEGAL_DOCUMENT_CONFLICT: {
        code: 'LEGAL_DOCUMENT_CONFLICT',
        statusCode: 409,
        message: 'El documento legal ha sido modificado. Actualiza la información antes de continuar.'
    },

});