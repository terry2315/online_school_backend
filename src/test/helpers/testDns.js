import dns from 'node:dns';
import { isIP } from 'node:net';
import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';

// ========================================
// TEST DNS CONFIGURATION
// ========================================

const TEST_ENV_PATH = new URL(
    '../../../.env.test',
    import.meta.url
);

const environment = dotenv.parse(
    readFileSync(TEST_ENV_PATH)
);

const rawServers = environment.TEST_DNS_SERVERS?.trim();

// ========================================
// APPLY OPTIONAL DNS CONFIGURATION
// ========================================

if (rawServers) {
    if (environment.NODE_ENV !== 'test') {
        throw new Error(
            'La configuración DNS solo está autorizada para testing.'
        );
    }

    const servers = rawServers
        .split(',')
        .map(server => server.trim());

    if (servers.some(server => isIP(server) === 0)) {
        throw new Error(
            'TEST_DNS_SERVERS contiene direcciones IP inválidas.'
        );
    }

    dns.setServers(servers);
}