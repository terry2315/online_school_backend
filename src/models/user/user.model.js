import mongoose from 'mongoose';
import { ROLES } from '../../constants/user/roles.constants.js';
import { calculateAge } from '../../utils/date/calculateAge.js';
import { REGEX } from '../../constants/common/regex.constants.js';
import { isValidCountry } from '../../utils/validation/isValidCountry.js';

const User = new mongoose.Schema(

    {
        first_name: {
            type: String,
            required: true,
            trim: true,
            minlength: [2, 'El nombre debe tener al menos 2 caracteres.'],
            maxlength: [50, 'El nombre no puede superar los 50 caracteres.'],
            match: [/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, 'El nombre solo puede contener letras y separadores validos']
        },

        last_name: {
            type: String,
            required: true,
            trim: true,
            minlength: [2, 'El apellido solo puede contener al menos 2 caracteres.'],
            maxlength: [50, 'El apellido no puede superar los 50 caracteres.'],
            match: [/^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u, 'El apellido solo puede contener letras, espacios y acentos.']
        },

        birthDate: {
            type: Date,
            required: [true, 'La fecha de nacimiento es obligatoria'],
            validate: {
                validator: function (value) {
                    if (!(value instanceof Date)) return false;

                    if (Number.isNaN(value.getTime())) return false;

                    const age = calculateAge(value);

                    return age >= 18 && age <= 120;
                },
                message: 'Debes ser mayor de 18 años para registarte.'
            }
        },

        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'El email debe contener un formato valido.']
        },

        emailVerified: {
            type: Boolean,
            default: false
        },

        phone: {
            type: String,
            trim: true,
            match: [/^\+[1-9]\d{6,14}$/, 'El teléfono debe tener un formato internacional válido.']
        },

        country: {
            type: String,

            required: false,

            trim: true,

            uppercase: true,

            validate: {
                validator: function (value) {

                    // Campo opcional.
                    if (value === undefined) {
                        return true;
                    }

                    // Rechazar null y otros tipos.
                    if (typeof value !== 'string') {
                        return false;
                    }

                    // No almacenar cadenas vacías.
                    if (value.trim() === '') {
                        return false;
                    }

                    // Verificar formato Alpha-2.
                    if (!REGEX.country.test(value)) {
                        return false;
                    }

                    // Verificar existencia en el catálogo ISO.
                    return isValidCountry(value);
                },

                message: 'El país debe ser un código ISO Alpha-2 válido.'
            }
        },

        role: {
            type: String,
            enum: Object.values(ROLES),
            default: ROLES.USER
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },

    {
        timestamps: true,
        versionKey: false
    }

);

export default mongoose.model('User', User, 'users');

