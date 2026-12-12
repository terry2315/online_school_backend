export const REGEX = Object.freeze({
    first_name: /^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u,
    last_name: /^[\p{L}]+(?:[ '\u2019-][\p{L}]+)*$/u,
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    phone: /^\+[1-9]\d{6,14}$/,
    country: /^[A-Z]{2}$/,
    password: /\p{L}/u
});