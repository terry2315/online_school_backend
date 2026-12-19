import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ========================================
// TEST DATABASE CONSTANTS
// ========================================

const TEST_DATABASE_NAME = 'online_school_test';

const TEST_ENV_PATH = fileURLToPath(
    new URL('../../../.env.test', import.meta.url)
);

const CONNECTION_OPTIONS = Object.freeze({
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    maxPoolSize: 5,
    autoIndex: false,
    autoCreate: false
});

// ========================================
// LOAD TEST ENVIRONMENT
// ========================================

const loadTestEnvironment = () => {
    let content;

    try {
        content = readFileSync(TEST_ENV_PATH);
    } catch {
        throw new Error(
            'No fue posible cargar el archivo .env.test.'
        );
    }

    return dotenv.parse(content);
};

// ========================================
// VALIDATE TEST ENVIRONMENT
// ========================================

const validateTestEnvironment = (environment) => {
    const {
        NODE_ENV,
        MONGODB_TEST_URI,
        MONGODB_TEST_DB_NAME
    } = environment;

    if (NODE_ENV !== 'test') {
        throw new Error(
            'El entorno debe estar configurado como test.'
        );
    }

    if (
        typeof MONGODB_TEST_URI !== 'string' ||
        !MONGODB_TEST_URI.trim()
    ) {
        throw new Error(
            'MONGODB_TEST_URI es obligatoria.'
        );
    }

    if (!/^mongodb(?:\+srv)?:\/\//.test(MONGODB_TEST_URI)) {
        throw new Error(
            'MONGODB_TEST_URI no contiene un protocolo MongoDB válido.'
        );
    }

    if (MONGODB_TEST_DB_NAME !== TEST_DATABASE_NAME) {
        throw new Error(
            'El nombre de la base de datos de testing no está autorizado.'
        );
    }

    return Object.freeze({
        NODE_ENV,
        MONGODB_TEST_URI: MONGODB_TEST_URI.trim(),
        MONGODB_TEST_DB_NAME
    });
};

// ========================================
// ASSERT TEST DATABASE
// ========================================

export const assertTestDatabase = () => {
    const { connection } = mongoose;

    if (connection.readyState !== 1) {
        throw new Error(
            'No existe una conexión activa con MongoDB de testing.'
        );
    }

    if (connection.name !== TEST_DATABASE_NAME) {
        throw new Error(
            'Operación bloqueada: la base de datos no está autorizada.'
        );
    }

    return true;
};

// ========================================
// CONNECT TEST DATABASE
// ========================================

export const connectTestDatabase = async () => {
    if (mongoose.connection.readyState !== 0) {
        throw new Error(
            'Ya existe una conexión MongoDB activa o en proceso.'
        );
    }

    const environment = validateTestEnvironment(
        loadTestEnvironment()
    );

    try {
        await mongoose.connect(
            environment.MONGODB_TEST_URI,
            {
                ...CONNECTION_OPTIONS,
                dbName: TEST_DATABASE_NAME
            }
        );

        assertTestDatabase();

        return mongoose.connection;

    } catch (error) {
        // Diagnóstico técnico sin mostrar credenciales.
        console.error('[TEST DATABASE ERROR]', {
            name: error.name,
            code: error.code ?? 'NOT_AVAILABLE',
            codeName: error.codeName ?? 'NOT_AVAILABLE',
            syscall: error.syscall ?? 'NOT_AVAILABLE'
        });

        try {
            await mongoose.disconnect();
        } catch {
            console.error(
                '[TEST DATABASE ERROR] No fue posible cerrar la conexión.'
            );
        }

        throw new Error(
            'No fue posible establecer una conexión segura con MongoDB de testing.'
        );
    }
};

// ========================================
// INITIALIZE TEST INDEXES
// ========================================

export const initializeTestIndexes = async (models) => {
    assertTestDatabase();

    if (!Array.isArray(models) || models.length === 0) {
        throw new Error(
            'Debes proporcionar los modelos que serán inicializados.'
        );
    }

    for (const model of models) {
        assertTestDatabase();

        if (
            typeof model?.createCollection !== 'function' ||
            typeof model?.createIndexes !== 'function' ||
            model.db !== mongoose.connection
        ) {
            throw new Error(
                'Se ha proporcionado un modelo inválido o asociado a otra conexión.'
            );
        }

        await model.createCollection();
        await model.createIndexes();
    }
};

// ========================================
// GET TEST DATABASE INFORMATION
// ========================================

export const getTestDatabaseInfo = () => {
    assertTestDatabase();

    return Object.freeze({
        database: mongoose.connection.name,
        readyState: mongoose.connection.readyState,
        connected: mongoose.connection.readyState === 1
    });
};

// ========================================
// DISCONNECT TEST DATABASE
// ========================================

export const disconnectTestDatabase = async () => {
    if (mongoose.connection.readyState === 0) {
        return;
    }

    assertTestDatabase();

    await mongoose.disconnect();
};