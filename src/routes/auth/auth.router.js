import { Router } from 'express';
import { asyncHandler } from '../../middlewares/asyncHandler.js';
import { authenticateJWT } from '../../middlewares/authenticateJWT.js';
import { optionalAuthenticateJWT } from '../../middlewares/optionalAuthenticateJWT.js';
import { validateRequestOrigin } from '../../middlewares/validateRequestOrigin.js';
import { csrfProtection } from '../../middlewares/csrfProtection.js';

import {
    registerlocal, loginGoogle, loginLocal, linkGoogle,
    registerGoogle, logout, getCsrfToken
} from '../../controllers/auth.controller.js';

const router = Router();

// Registro tradicional.
router.post('/register', validateRequestOrigin, asyncHandler(registerlocal));

// Autenticación con Google.
router.post('/google', validateRequestOrigin, asyncHandler(loginGoogle));

// Autenticación tradicional.
router.post('/login', validateRequestOrigin, asyncHandler(loginLocal));

// Vinculación de Google.
router.post('/google/link', validateRequestOrigin, authenticateJWT, csrfProtection, asyncHandler(linkGoogle));

// Registro mediante Google.
router.post('/google/register', validateRequestOrigin, asyncHandler(registerGoogle));

// Obtener token CSRF para la sesión autenticada mediante cookie.
router.get('/csrf', validateRequestOrigin, authenticateJWT, (req, res, next) => {
    if (req.auth?.method !== 'cookie') {
        return res.status(403).json({
            status: 'error',
            code: 'CSRF_ORIGIN_FORBIDDEN',
            message: 'Este recurso requiere una sesión autenticada mediante cookie.'
        });
    }
    return next();
}, asyncHandler(getCsrfToken));

// Cerrar sesión.
router.post('/logout', validateRequestOrigin, optionalAuthenticateJWT, csrfProtection, asyncHandler(logout));

// Consultar usuario autenticado.
router.get('/me', authenticateJWT, (req, res) => {
    return res.status(200).json({
        status: 'success',
        message: 'Usuario autenticado correctamente.',
        data: { user: req.user }
    });
});

export default router;