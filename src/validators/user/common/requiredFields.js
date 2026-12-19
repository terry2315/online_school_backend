/**
 * Identifica los campos obligatorios ausentes o vacíos.
 *
 * @param {Object} data - Objeto que contiene los datos recibidos.
 * @param {string[]} fields - Lista de campos obligatorios.
 * @returns {string[]} Arreglo con los nombres de los campos faltantes.
 */
export const requiredFields = (data = {}, fields = []) => {

    return fields.filter((field) => {
        const value = data[field];

        return (
            value == null ||
            (typeof value === 'string' && value.trim() === '')
        );
    });
};