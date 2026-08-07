import { User } from './models/User.js';
import { getRepository } from 'fireorm';
import * as argon2 from 'argon2';

export const runAutoSeed = async () => {
    if (process.env.AUTO_SEED !== 'true') return;

    console.log('🔄 [Auto-Seed] AUTO_SEED ativado. Verificando integridade do banco de dados...');
    try {
        const userRepo = getRepository(User);
        const existingAdmin = await userRepo.whereEqualTo('email', 'admin@elosel.com.br').findOne();

        if (existingAdmin) {
            console.log('✅ [Auto-Seed] Super Admin já existe no banco.');
            return;
        }

        const PEPPER = process.env.PASSWORD_PEPPER;
        if (!PEPPER) {
            console.error('❌ [Auto-Seed] ERRO CRÍTICO: Variável PASSWORD_PEPPER faltando! Não foi possível criar o SuperAdmin.');
            return;
        }

        const adminPassword = process.env.SUPERADMIN_PASSWORD || 'Elo@2026';

        const adminUser = new User();
        adminUser.name = 'Super Administrador';
        adminUser.email = 'admin@elosel.com.br';

        const passwordWithPepper = adminPassword + PEPPER;
        adminUser.password = await argon2.hash(passwordWithPepper, { type: argon2.argon2id });

        adminUser.role = 'CEO';
        adminUser.accessLevel = 'Admin';
        adminUser.mustChangePassword = false;

        await userRepo.create(adminUser);
        console.log(`✅ [Auto-Seed] Super Admin (admin@elosel.com.br / [senha via SUPERADMIN_PASSWORD]) criado com sucesso!`);
    } catch (e: any) {
        console.error('❌ [Auto-Seed] Erro ao criar SuperAdmin:', e.message);
    }
};
