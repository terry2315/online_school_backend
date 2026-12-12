export const createFieldError = (errorDefinition, params = {}) => {

    // 1. Validar que recibimos una definición correcta.
    if (
        errorDefinition === null ||
        typeof errorDefinition !== 'object' ||
        typeof errorDefinition.code !== 'string' ||
        typeof errorDefinition.message !== 'string'
    ) {
        throw new TypeError('La definición del error de campo no es válida.');
    }

    // 2. Validar los parámetros de traducción.
    if (
        params === null ||
        typeof params !== 'object' ||
        Array.isArray(params)
    ) {
        throw new TypeError('Los parámetros del error deben ser un objeto.');
    }

    // 3. Construir error estructurado.
    return {
        code: errorDefinition.code,
        message: errorDefinition.message,
        params
    };
};