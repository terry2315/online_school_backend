import assert from 'node:assert/strict';

import { validateCreateUser } from '../../../validators/user/validateCreateUser.js';

const baseUser = {
    first_name: 'Alejandro',
    last_name: 'Martínez',
    email: 'alejandro.i18n@example.com',
    birthDate: '1994-05-18',
    password: 'Alejandro123!'
};

const testCases = [

    {
        field: 'first_name',
        value: 'A',
        expectedCode: 'INVALID_FIRST_NAME'
    },

    {
        field: 'last_name',
        value: '1',
        expectedCode: 'INVALID_LAST_NAME'
    },

    {
        field: 'email',
        value: 'correo-invalido',
        expectedCode: 'INVALID_EMAIL'
    },

    {
        field: 'password',
        value: 'abc',
        expectedCode: 'PASSWORD_TOO_SHORT'
    },

    {
        field: 'password',
        value: '12345678',
        expectedCode: 'PASSWORD_REQUIRES_LETTER'
    },

    {
        field: 'country',
        value: 'ZZ',
        expectedCode: 'INVALID_COUNTRY'
    },

    {
        field: 'phone',
        value: '123456',
        expectedCode: 'INVALID_PHONE'
    },

    {
        field: 'birthDate',
        value: '1994/05/18',
        expectedCode: 'INVALID_DATE_FORMAT'
    },

    {
        field: 'birthDate',
        value: '2015-05-18',
        expectedCode: 'INVALID_AGE'
    }

];

let passed = 0;

for (const testCase of testCases) {

    const data = {
        ...baseUser,
        [testCase.field]: testCase.value
    };

    let validationError;

    try {

        validateCreateUser(data);

    } catch (error) {

        if (error.name !== 'AppError') {
            throw error;
        }

        validationError = error;
    }

    assert.ok(
        validationError,
        `No se generó un error para ${testCase.field}`
    );

    assert.equal(
        validationError.code,
        'INVALID_USER_DATA'
    );

    const fieldError =
        validationError.details?.[testCase.field];

    assert.ok(
        fieldError,
        `No existe details.${testCase.field}`
    );

    assert.equal(
        fieldError.code,
        testCase.expectedCode
    );

    assert.equal(
        typeof fieldError.message,
        'string'
    );

    assert.equal(
        typeof fieldError.params,
        'object'
    );

    passed++;

}

console.log(
    `Pruebas i18n registro local superadas: ${passed}/${testCases.length}`
);