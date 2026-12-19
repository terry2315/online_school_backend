import { registerLocalService, loginGoogleService, loginLocalService } from '../services/auth/auth.service.js';
import { linkGoogleService } from '../services/auth/linkGoogle.service.js';
import { registerGoogleService } from '../services/auth/registerGoogle.service.js';
import { AUTH_COOKIE_NAME, AUTH_COOKIE_OPTIONS, AUTH_COOKIE_CLEAR_OPTIONS } from '../config/authCookie.config.js';
import { generateCsrfToken } from '../utils/csrf/generateCsrfToken.js';


// Registro tradicional.
export const registerlocal = async (req, res) => {
    const user = await registerLocalService(req.body);
    return res.status(201).json({
        status: 'success',
        message: 'Usuario registrado correctamente.',
        data: user
    });
};

// Login mediante Google.
export const loginGoogle = async (req, res) => {
    const { idToken } = req.body ?? {};
    const result = await loginGoogleService(idToken);

    res.cookie(AUTH_COOKIE_NAME, result.accessToken, AUTH_COOKIE_OPTIONS);

    return res.status(200).json({
        status: 'success',
        message: 'Inicio de sesión con Google exitoso.',
        data: { user: result.user }
    });
};

// Login tradicional.
export const loginLocal = async (req, res) => {
    const result = await loginLocalService(req.body);

    res.cookie(AUTH_COOKIE_NAME, result.accessToken, AUTH_COOKIE_OPTIONS);

    return res.status(200).json({
        status: 'success',
        message: 'Inicio de sesión exitoso.',
        data: { user: result.user }
    });
};

// Vincular Google a una cuenta autenticada.
export const linkGoogle = async (req, res) => {
    const result = await linkGoogleService(req.user.id, req.body);
    return res.status(200).json({
        status: 'success',
        message: 'Cuenta Google vinculada correctamente.',
        data: result
    });
};

// Registro mediante Google.
export const registerGoogle = async (req, res) => {
    const result = await registerGoogleService(req.body);

    res.cookie(AUTH_COOKIE_NAME, result.accessToken, AUTH_COOKIE_OPTIONS);

    return res.status(201).json({
        status: 'success',
        message: 'Usuario registrado correctamente mediante Google.',
        data: { user: result.user }
    });
};

// Logout
export const logout = async (req, res) => {
    res.clearCookie(AUTH_COOKIE_NAME, AUTH_COOKIE_CLEAR_OPTIONS);

    return res.status(200).json({
        status: 'success',
        message: 'Sesión cerrada correctamente.'
    });
};

// Generar un token CSRF para la sesión autenticada.
export const getCsrfToken = async (req, res) => {
    const csrfToken = generateCsrfToken(req.auth.sessionId);

    res.setHeader('Cache-Control', 'no-store');

    return res.status(200).json({
        status: 'success',
        message: 'Token CSRF generado correctamente.',
        data: { csrfToken }
    });
};