import 'dotenv/config';
import { connectDB } from './config/dataBase.js';
import { env } from './config/env.config.js';
import app from './app.js';
import dns from 'node:dns';


dns.setServers(['1.1.1.1', '8.8.8.8']);

const PORT = env.PORT;

const startServer = async () => {

    try {

        await connectDB();

        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error('Error al intentar arrancar el servidor', error.message);
    }

};

startServer();