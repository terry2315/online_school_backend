export const AUTH_COOKIE_NAME = 'online_school_session';

const isProduction = process.env.NODE_ENV === 'production';

export const AUTH_COOKIE_OPTIONS = Object.freeze({
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 1000
});

export const AUTH_COOKIE_CLEAR_OPTIONS = Object.freeze({
    httpOnly: AUTH_COOKIE_OPTIONS.httpOnly,
    secure: AUTH_COOKIE_OPTIONS.secure,
    sameSite: AUTH_COOKIE_OPTIONS.sameSite,
    path: AUTH_COOKIE_OPTIONS.path
});