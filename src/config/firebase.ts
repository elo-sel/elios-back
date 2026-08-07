import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fireorm from 'fireorm';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

type CredentialSource = 'local-file' | 'env-var' | 'adc';

let credentialSource: CredentialSource = 'adc';
let serviceAccount: any = null;

// 1. Tenta carregar o arquivo local (Desenvolvimento)
try {
    const serviceAccountPath = path.resolve(process.cwd(), 'src/serviceAccountKey.json');
    if (fs.existsSync(serviceAccountPath)) {
        const fileContent = fs.readFileSync(serviceAccountPath, 'utf8');
        serviceAccount = JSON.parse(fileContent);
        credentialSource = 'local-file';
    }
} catch (e) {
    // Arquivo não encontrado ou inválido, tenta próxima opção
}

// 2. Tenta carregar via variável de ambiente (Render, Railway, Heroku, etc.)
if (credentialSource === 'adc' && process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    try {
        const rawJson = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
        // Suporta tanto JSON puro quanto base64
        const decoded = rawJson.startsWith('{')
            ? rawJson
            : Buffer.from(rawJson, 'base64').toString('utf8');
        serviceAccount = JSON.parse(decoded);
        credentialSource = 'env-var';
    } catch (e) {
        console.error('Erro ao parsear GOOGLE_APPLICATION_CREDENTIALS_JSON:', e);
    }
}

if (credentialSource === 'adc') {
    console.log('Credencial via arquivo ou env var não encontrada. Usando Application Default Credentials (GCP IAM)...');
}

let app: any;
if (serviceAccount) {
    // Inicializa usando credencial explícita (arquivo local ou env var)
    console.log(`🔑 Firebase autenticando via [${credentialSource}] para projeto: ${serviceAccount.project_id}`);
    app = initializeApp({
        credential: cert(serviceAccount),
        databaseURL: `https://${serviceAccount.project_id}.firebaseio.com`,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || `${serviceAccount.project_id}.appspot.com`
    });
} else {
    // Fallback: Application Default Credentials (somente funciona em GCP nativo)
    app = initializeApp({
        credential: applicationDefault(),
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET || ''
    });
}

import { getStorage } from 'firebase-admin/storage';

const databaseId = process.env.FIREBASE_DATABASE_ID || '(default)';
const firestore = getFirestore(app, databaseId);
firestore.settings({ ignoreUndefinedProperties: true });

const bucket: any = getStorage(app).bucket();

// O FireORM é inicializado normalmente aqui
fireorm.initialize(firestore);

console.log(`🔥 Firebase conectado! Banco de dados: [${databaseId}]`);

export { app as admin, firestore, bucket };