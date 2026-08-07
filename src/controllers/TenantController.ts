import { Request, Response } from 'express';
import { getRepository } from 'fireorm';
import { Tenant } from '../models/Tenant.js';
import { User } from '../models/User.js';

export const TenantController = {

    // Listar todos os tenants (empresas)
    async index(req: Request, res: Response) {
        try {
            const repo = getRepository(Tenant);
            const tenants = await repo.find();
            return res.json(tenants);
        } catch (error) {
            return res.status(500).json({ error: 'Erro ao buscar empresas' });
        }
    },

    // Criar novo tenant + admin automático da empresa
    async create(req: Request, res: Response) {
        try {
            const data = req.body;
            const repo = getRepository(Tenant);
            const userRepo = getRepository(User);

            // Verifica CNPJ duplicado
            if (data.cnpj) {
                const existing = await repo.whereEqualTo('cnpj', data.cnpj).findOne();
                if (existing) return res.status(400).json({ error: 'CNPJ já cadastrado' });
            }

            // Verifica email duplicado
            const existingUser = await userRepo.whereEqualTo('email', data.email).findOne();
            if (existingUser) return res.status(400).json({ error: 'Este email já está vinculado a outro usuário.' });

            const tenant = new Tenant();
            Object.assign(tenant, data);
            tenant.usuariosCount = 1; // Conta o admin que será criado
            tenant.createdAt = new Date();

            // Configura expiração (POC = 15 dias por padrão)
            let expiracaoDias = data.diasValidade;
            if (data.plano === 'POC' && !expiracaoDias) expiracaoDias = 15;

            if (expiracaoDias) {
                tenant.diasValidade = expiracaoDias;
                const validDate = new Date();
                validDate.setDate(validDate.getDate() + Number(expiracaoDias));
                tenant.validUntil = validDate;
            }

            const saved = await repo.create(tenant);

            // CRIA O USUÁRIO PROPRIETÁRIO DO TENANT AUTOMATICAMENTE
            const adminUser = new User();
            adminUser.name = data.empresa;
            adminUser.email = data.email;
            adminUser.password = 'Elo@2026'; // Senha provisória — será migrada no 1º login
            adminUser.role = 'PROPRIETARIO';
            adminUser.accessLevel = 'Admin';
            adminUser.mustChangePassword = true;
            adminUser.tenantId = saved.id;

            await userRepo.create(adminUser);

            return res.status(201).json(saved);
        } catch (error) {
            console.error('Erro ao criar tenant:', error);
            return res.status(500).json({ error: 'Erro ao criar empresa' });
        }
    },

    // Atualizar tenant
    async update(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const repo = getRepository(Tenant);

            const tenant = await repo.findById(id);
            if (!tenant) return res.status(404).json({ error: 'Empresa não encontrada' });

            Object.assign(tenant, req.body);

            if (req.body.diasValidade) {
                const validDate = new Date();
                validDate.setDate(validDate.getDate() + Number(req.body.diasValidade));
                tenant.validUntil = validDate;
            }

            await repo.update(tenant);
            return res.json(tenant);
        } catch (e) {
            return res.status(500).json({ error: 'Erro ao atualizar empresa' });
        }
    },

    // Deletar tenant
    async delete(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            await getRepository(Tenant).delete(id);
            return res.status(204).send();
        } catch (e) {
            return res.status(500).json({ error: 'Erro ao excluir empresa' });
        }
    }
};
