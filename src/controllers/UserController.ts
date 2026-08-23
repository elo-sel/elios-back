import { Request, Response } from 'express';
import { getRepository } from 'fireorm';
import * as argon2 from 'argon2';
import { User } from '../models/User.js';
import { Tenant } from '../models/Tenant.js';

const PEPPER = process.env.PASSWORD_PEPPER;

if (!PEPPER) {
    console.error('ERRO CRÍTICO: A variável de ambiente PASSWORD_PEPPER não foi definida!');
}

const processing_normalizePhone = (value: unknown): string => {
    const digits = String(value || '').replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) throw new Error('Informe um celular válido com DDI e DDD.');
    return `+${digits}`;
};

export const UserController = {

    // Login (Argon2id + Pepper com migração automática de plaintext)
    async login(req: Request, res: Response) {
        try {
            const { email, password } = req.body;
            const repo = getRepository(User);

            const user = await repo.whereEqualTo('email', email).findOne();
            if (!user) {
                return res.status(401).json({ error: 'Credenciais inválidas' });
            }

            let isPasswordValid = false;
            let needsMigration = false;

            // DETECÇÃO DE FORMATO: Argon2 hash ou plaintext legado
            if (user.password.startsWith('$argon2')) {
                const passwordWithPepper = password + PEPPER;
                isPasswordValid = await argon2.verify(user.password, passwordWithPepper);
            } else {
                isPasswordValid = (user.password === password);
                if (isPasswordValid) needsMigration = true;
            }

            if (!isPasswordValid) {
                return res.status(401).json({ error: 'Credenciais inválidas' });
            }

            // MIGRAÇÃO AUTOMÁTICA EM BACKGROUND
            if (needsMigration && PEPPER) {
                try {
                    const passwordWithPepper = password + PEPPER;
                    const hashedPassword = await argon2.hash(passwordWithPepper, { type: argon2.argon2id });
                    user.password = hashedPassword;
                    await repo.update(user);
                    console.log(`[Segurança] Usuário ${email} migrado para Argon2id+Pepper.`);
                } catch (migrationError) {
                    console.error(`Erro ao migrar senha de ${email}:`, migrationError);
                }
            }

            // Validação de Tenant (se não for CEO/SuperAdmin)
            if (user.tenantId) {
                const tenantRepo = getRepository(Tenant);
                const tenant = await tenantRepo.findById(user.tenantId);
                if (tenant) {
                    if (tenant.status === 'BLOQUEADO') {
                        return res.status(403).json({ error: 'Acesso negado: A licença da sua empresa está bloqueada.' });
                    }
                    if (tenant.validUntil && new Date(tenant.validUntil) < new Date()) {
                        tenant.status = 'BLOQUEADO';
                        await tenantRepo.update(tenant);
                        return res.status(403).json({ error: 'Acesso negado: A licença da sua empresa expirou.' });
                    }
                }
            }

            // Atualiza métricas de acesso
            user.lastAccess = new Date().toISOString();
            user.accessCount = (user.accessCount || 0) + 1;
            repo.update(user).catch(e => console.error('Erro ao atualizar acesso:', e));

            const { password: _, ...userData } = user;
            return res.json(userData);

        } catch (error) {
            console.error('Erro no login:', error);
            return res.status(500).json({ error: 'Erro no login' });
        }
    },

    // Listar usuários (filtra por tenantId se informado, exclui CEO da lista pública)
    async index(req: Request, res: Response) {
        try {
            const repo = getRepository(User);
            const tenantId = req.query.tenantId as string | undefined;

            let users;
            if (tenantId) {
                users = await repo.whereEqualTo('tenantId', tenantId).find();
            } else {
                const allUsers = await repo.find();
                users = allUsers.filter(u => u.role !== 'CEO');
            }

            const safeUsers = users.map(({ password, ...u }) => u);
            return res.json(safeUsers);
        } catch (error) {
            return res.status(500).json({ error: 'Erro ao buscar usuários' });
        }
    },

    // Criar usuário
    async create(req: Request, res: Response) {
        try {
            const { name, email, role, accessLevel, tenantId, phone, whatsappOptIn } = req.body;
            if (!name || !email || !role || !phone) return res.status(400).json({ error: 'Nome, email, função e celular são obrigatórios.' });
            if (!['TECNICO', 'AUXILIAR', 'GERENTE_UNIDADE'].includes(role)) return res.status(400).json({ error: 'Função inválida para a equipe.' });
            const normalizedPhone = processing_normalizePhone(phone);
            const repo = getRepository(User);

            const existing = await repo.whereEqualTo('email', email).findOne();
            if (existing) return res.status(400).json({ error: 'Email já cadastrado' });

            // Verificação de limite de usuários por plano
            if (tenantId) {
                const tenantRepo = getRepository(Tenant);
                const tenant = await tenantRepo.findById(tenantId);
                if (tenant) {
                    const usersInTenant = await repo.whereEqualTo('tenantId', tenantId).find();
                    let limit = 0;
                    if (tenant.plano === 'POC') limit = 1;
                    else if (tenant.plano === 'Start') limit = 5;
                    else if (tenant.plano === 'Pro') limit = 12;
                    else if (tenant.plano === 'Enterprise') limit = tenant.enterpriseUserLimit || 35;

                    if (usersInTenant.length >= limit) {
                        return res.status(403).json({ error: 'Limite de usuários do plano atingido. Faça um upgrade.' });
                    }
                }
            }

            const user = new User();
            user.name = name;
            user.email = email;
            user.password = 'Elo@2026'; // Senha provisória
            user.role = role;
            user.accessLevel = accessLevel || (role === 'GERENTE_UNIDADE' ? 'Gerencial' : 'Operacional');
            user.phone = normalizedPhone;
            user.whatsappOptIn = Boolean(whatsappOptIn);
            user.mustChangePassword = true;
            user.tenantId = tenantId;

            const saved = await repo.create(user);

            // Atualiza contador no tenant
            if (tenantId) {
                const tenantRepo = getRepository(Tenant);
                const tenant = await tenantRepo.findById(tenantId);
                if (tenant) {
                    const allUsers = await repo.whereEqualTo('tenantId', tenantId).find();
                    tenant.usuariosCount = allUsers.length;
                    await tenantRepo.update(tenant);
                }
            }

            const { password: _, ...userData } = saved;
            return res.json(userData);
        } catch (error) {
            return res.status(500).json({ error: 'Erro ao criar usuário' });
        }
    },

    // Heartbeat (incrementa totalTimeOnline)
    async heartbeat(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const repo = getRepository(User);
            const user = await repo.findById(id);
            if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

            user.lastAccess = new Date().toISOString();
            user.totalTimeOnline = (user.totalTimeOnline || 0) + 1;
            await repo.update(user);

            return res.json({ ok: true });
        } catch (e) {
            return res.status(500).json({ error: 'Erro no heartbeat' });
        }
    },

    // Troca de senha
    async changePassword(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const { newPassword } = req.body;
            const repo = getRepository(User);

            const user = await repo.findById(id);
            if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
            if (!PEPPER) return res.status(500).json({ error: 'Erro de configuração do servidor' });

            const passwordWithPepper = newPassword + PEPPER;
            user.password = await argon2.hash(passwordWithPepper, { type: argon2.argon2id });
            user.mustChangePassword = false;
            await repo.update(user);

            const { password: _, ...userData } = user;
            return res.json(userData);
        } catch (e) {
            return res.status(500).json({ error: 'Erro ao alterar a senha' });
        }
    },

    // Reset de senha (por administradores)
    async resetPassword(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const repo = getRepository(User);

            const user = await repo.findById(id);
            if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
            
            // Define senha temporária "Elo@2026" - o próprio login cuidará de fazer o hash
            user.password = 'Elo@2026';
            user.mustChangePassword = true;
            await repo.update(user);

            return res.json({ success: true, message: 'Senha resetada para o padrão com sucesso.' });
        } catch (e) {
            return res.status(500).json({ error: 'Erro ao resetar a senha' });
        }
    },

    // Deletar usuário
    async delete(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const repo = getRepository(User);
            const user = await repo.findById(id);
            await repo.delete(id);

            if (user?.tenantId) {
                const tenantRepo = getRepository(Tenant);
                const tenant = await tenantRepo.findById(user.tenantId);
                if (tenant) {
                    const allUsers = await repo.whereEqualTo('tenantId', user.tenantId).find();
                    tenant.usuariosCount = allUsers.length;
                    await tenantRepo.update(tenant);
                }
            }

            return res.status(204).send();
        } catch (e) {
            return res.status(500).json({ error: 'Erro ao excluir usuário' });
        }
    },

    // Atualizar usuário
    async update(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const repo = getRepository(User);
            const user = await repo.findById(id);
            if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

            if (req.body.phone !== undefined) user.phone = processing_normalizePhone(req.body.phone);
            if (req.body.name !== undefined) user.name = req.body.name;
            if (req.body.email !== undefined) user.email = req.body.email;
            if (req.body.role !== undefined) user.role = req.body.role;
            if (req.body.accessLevel !== undefined) user.accessLevel = req.body.accessLevel;
            if (req.body.whatsappOptIn !== undefined) user.whatsappOptIn = Boolean(req.body.whatsappOptIn);
            await repo.update(user);

            const { password: _, ...userData } = user;
            return res.json(userData);
        } catch (e) {
            return res.status(500).json({ error: 'Erro ao atualizar usuário' });
        }
    }
};
