import jwt from 'jsonwebtoken';
import { env } from '../config/env.config.js';

export const generateToken = (userId) => {

    return jwt.sign(
        {
            sub: userId.toString()
        },
        env.JWT_SECRET,
        {
            expiresIn: env.JWT_EXPIRES_IN || '1h',
            algorithm: 'HS256'
        }
    );

}
