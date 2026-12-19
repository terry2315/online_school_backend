import assert from 'node:assert/strict';
import { validateGoogleRegistration } from '../../../validators/auth/registration/validateGoogleRegistration.js';

const baseData = {
    first_name: 'Alejandro',
    last_name: 'Martínez',
    birthDate: '1994-05-18'
};

const testCases = [
    { field: 'first_name', value: 'A', expectedCode: 'INVALID_FIRST_NAME' },
    { field: 'last_name', value: '1', expectedCode: 'INVALID_LAST_NAME' },
    { field: 'birthDate', value: '1994/05/18', expectedCode: 'INVALID_DATE_FORMAT' },
    { field: 'birthDate', value: '2015-05-18', expectedCode: 'INVALID_AGE' },
    { field: 'country', value: 'ZZ', expectedCode: 'INVALID_COUNTRY' },
    { field: 'country', value: null, expectedCode: 'INVALID_COUNTRY' },
    { field: 'country', value: 123, expectedCode: 'INVALID_COUNTRY' }
];

let passed = 0;

for (const { field, value, expectedCode } of testCases) {
    const data = { ...baseData, [field]: value };
    let validationError;

    try {
        validateGoogleRegistration(data);
    } catch (error) {
        if (error.name !== 'AppError') throw error;
        validationError = error;
    }

    assert.ok(validationError, `No se generó un error para ${field}`);
    assert.equal(validationError.code, 'INVALID_GOOGLE_REGISTRATION_DATA');

    const fieldError = validationError.details?.[field];

    assert.ok(fieldError, `No existe details.${field}`);
    assert.equal(fieldError.code, expectedCode);
    assert.equal(typeof fieldError.message, 'string');
    assert.ok(fieldError.message.length > 0);
    assert.deepEqual(Object.keys(fieldError).sort(), ['code', 'message', 'params']);
    assert.equal(typeof fieldError.params, 'object');

    passed++;
}

console.log(`Pruebas i18n registro Google superadas: ${passed}/${testCases.length}`);

const invalidData = {
    first_name: 'A',
    last_name: '1',
    birthDate: '2015-05-18',
    country: 'ZZ'
};

assert.throws(
    () => validateGoogleRegistration(invalidData),
    (error) => {
        assert.equal(error.code, 'INVALID_GOOGLE_REGISTRATION_DATA');
        assert.equal(error.details.first_name.code, 'INVALID_FIRST_NAME');
        assert.equal(error.details.last_name.code, 'INVALID_LAST_NAME');
        assert.equal(error.details.birthDate.code, 'INVALID_AGE');
        assert.equal(error.details.country.code, 'INVALID_COUNTRY');
        return true;
    }
);

console.log('Prueba de acumulación de errores Google superada.');