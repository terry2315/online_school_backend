import { registerLocalService, loginGoogleService, loginLocalService } from '../services/auth/auth.service.js';
import { linkGoogleService } from '../services/auth/linkGoogle.service.js';
import { registerGoogleService } from '../services/auth/registerGoogle.Service.js';

export const registerlocal = async (req, res) => {

    const user = await registerLocalService(req.body);

    return res.status(201).json({
        status: 'success',
        message: 'Usuario registrado correctamente.',
        data: user
    });
};

export const loginGoogle = async (req, res) => {

    const { idToken } = req.body ?? {};

    const result = await loginGoogleService(idToken);

    return res.status(200).json({
        status: 'success',
        message: 'Inicio de session con Google exitoso.',
        data: result
    });

}

export const loginLocal = async (req, res) => {

    const result = await loginLocalService(req.body);

    return res.status(200).json({
        status: 'success',
        message: 'Inicio de session exitoso',
        data: result
    });

}

export const linkGoogle = async (req, res) => {

    const userId = req.user.id;

    const result = await linkGoogleService(userId, req.body);

    return res.status(200).json({
        status: 'success',
        message: 'Cuenta Google vinculada correctamente',
        data: result
    });

}

export const registerGoogle = async (req, res) => {

    const result = await registerGoogleService(req.body);

    return res.status(201).json({
        status: 'success',
        message: 'Usuario registrado correctamente mediante goggle',
        data: result
    });

}