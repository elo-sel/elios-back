import 'reflect-metadata'; // DEVE ser a PRIMEIRA linha — obrigatório para FireORM
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import './config/firebase.js'; // SEMPRE logo após reflect-metadata
import routes from './routes.js';
import { runAutoSeed } from './autoSeed.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Suporta múltiplas origens separadas por vírgula. Remove trailing slash automaticamente.
// Ex: FRONTEND_URL=https://elios-elosel.vercel.app/,http://localhost:3000
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000')
    .split(',')
    .map(o => o.trim().replace(/\/$/, '')) // remove barra final para garantir match exato
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        // Permite requisições sem origin (ex: Postman, server-to-server)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        console.warn(`[CORS] Origem bloqueada: ${origin}`);
        return callback(new Error(`CORS: origem não permitida → ${origin}`));
    },
    credentials: true
}));

// Body parser com limite generoso para uploads base64
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

app.use('/api', routes);

runAutoSeed();

function startKeepAlive(url: string) {
    console.log(`[Keep-Alive] Configurado para pingar ${url}/health a cada 14 min.`);
    setInterval(async () => {
        try {
            const response = await fetch(`${url}/health`);
            if (response.ok) {
                console.log(`[Keep-Alive] Ping executado com sucesso às ${new Date().toISOString()}`);
            } else {
                console.warn(`[Keep-Alive] Ping falhou: ${response.statusText}`);
            }
        } catch (error) {
            console.error(`[Keep-Alive] Erro ao pingar:`, error instanceof Error ? error.message : error);
        }
    }, 14 * 60 * 1000); // 14 minutos
}

app.listen(PORT, () => {
    console.log(`🚀 API MaintenaSaaS rodando na porta ${PORT}`);

    // Verifica se está rodando no Render em prod para manter acordado
    if (process.env.NODE_ENV === 'production' && process.env.RENDER_EXTERNAL_URL) {
        startKeepAlive(process.env.RENDER_EXTERNAL_URL);
    }
});