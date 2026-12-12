const validateEnviroment = () => {

    const { PORT, MONGODB_URI, GOOGLE_CLIENT_ID, JWT_SECRET, JWT_EXPIRES_IN } = process.env;

    if (!PORT) {
        throw new Error('Debes ingresar variable PORT');
    }

    if (!MONGODB_URI) {
        throw new Error('Debes ingresar variable de connecion a mongoDB');
    }

    if (!GOOGLE_CLIENT_ID) {
        throw new Error('Debes ingresar variable de connecion a GOOGLE_CLIENT_ID');
    }

    if (!JWT_SECRET) {
        throw new Error('Debes ingresar variable de connecion a JWT_SECRET');
    }

    if (!JWT_EXPIRES_IN) {
        throw new Error('Debes ingresar variable de connecion a JWT_EXPIRES_IN');
    }

}

validateEnviroment();

export const env = Object.freeze({
    PORT: Number(process.env.port),
    MONGODB_URI: process.env.MONGODB_URI,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
});