import assert from 'node:assert/strict';
import User from '../../../models/user/user.model.js';

const testCases = [
    { country: 'VE', valid: true },
    { country: 'US', valid: true },
    { country: 'IL', valid: true },
    { country: 'PR', valid: true },

    // Normalización.
    { country: 've', valid: true, expected: 'VE' },
    { country: ' us ', valid: true, expected: 'US' },

    // Códigos inexistentes.
    { country: 'ZZ', valid: false },
    { country: 'XX', valid: false },
    { country: 'USA', valid: false },

    // Cadenas vacías.
    { country: '', valid: false },
    { country: '   ', valid: false },

    // Campo opcional.
    { country: undefined, valid: true },

    // Valor nulo.
    { country: null, valid: false }
];

const baseUser = {
    first_name: 'Alejandro',
    last_name: 'Martínez',
    email: 'alejandro.model.test@example.com',
    birthDate: new Date('1994-05-18')
};

let passed = 0;

for (const { country, valid, expected } of testCases) {

    const user = new User({
        ...baseUser,
        country
    });

    let validationError = null;

    try {

        // Ejecutar validaciones asíncronas de Mongoose.
        await user.validate();

    } catch (error) {

        // Solo capturar errores de validación.
        if (error.name !== 'ValidationError') {
            throw error;
        }

        validationError = error;
    }

    // Obtener el error específico del país.
    const countryError = validationError?.errors?.country;

    if (valid) {

        assert.equal(
            countryError,
            undefined,
            `Se rechazó un país válido: ${String(country)}`
        );

        // Comprobar que no existan otros errores.
        assert.equal(validationError, null);

        if (expected !== undefined) {
            assert.equal(user.country, expected);
        }

    } else {

        assert.ok(
            countryError,
            `Se aceptó un país inválido: ${String(country)}`
        );

    }

    passed++;
}

console.log(
    `Pruebas Mongoose country superadas: ${passed}/${testCases.length}`
);