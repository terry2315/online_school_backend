import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticateJWT } from '../middleware/authenticateJWT.js';
import {
    registerlocal,
    loginGoogle,
    loginLocal,
    linkGoogle,
    registerGoogle
} from '../controller/auth.controller.js';

const router = Router();

// Registro tradicional.
router.post('/register', asyncHandler(registerlocal));

// Inicio de sesión con Google.
router.post('/google', asyncHandler(loginGoogle));

// Inicio de sesión tradicional.
router.post('/login', asyncHandler(loginLocal));


router.post('/google/link', authenticateJWT, asyncHandler(linkGoogle));

router.post('/google/register', asyncHandler(registerGoogle));

router.get('/me', authenticateJWT, (req, res) => {

    return res.status(200).json({
        status: 'success',
        message: 'Usuario autenticado correctamente.',
        data: {
            user: req.user
        }
    });

});

export default router;