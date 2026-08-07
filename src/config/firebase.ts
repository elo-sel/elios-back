import { initializeApp, cert, applicationDefault, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import * as fireorm from 'fireorm';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

let isLocal = false;
let serviceAccount: any = null;

try {
    // 1. Tenta carregar o arquivo local (Ambiente de Desenvolvimento)
    const serviceAccountPath = path.resolve(process.cwd(), 'src/serviceAccountKey.json');
    if (fs.existsSync(serviceAccountPath)) {
        const fileContent = fs.readFileSync(serviceAccountPath, 'utf8');
        serviceAccount = JSON.parse(fileContent);
        isLocal = true;
    } else {
        throw new Error('Arquivo não encontrado no caminho esperado.');
    }
} catch (e) {
    // 2. Se não achar, assume que está em Produção (Cloud Run) e usará IAM (Application Default Credentials)
    console.log('Arquivo serviceAccountKey.json não encontrado. Iniciando via IAM (Application Default Credentials)...');
}

let app: any;
if (isLocal && serviceAccount) {
    // Inicializa usando o arquivo JSON local
    app = initializeApp({
        credential: cert(serviceAccount),
        databaseURL: `https://${serviceAccount.project_id}.firebaseio.com`,
        storageBucket: `${serviceAccount.project_id}.appspot.com`
    });
} else {
    // Inicializa usando a identidade do Cloud Run (GCP IAM)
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