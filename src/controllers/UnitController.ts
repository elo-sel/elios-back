import { Request, Response } from 'express';
import { getRepository } from 'fireorm';
import { Unit } from '../models/Unit.js';

export const UnitController = {
    // Listar unidades da empresa (tenantId)
    async index(req: Request, res: Response) {
        try {
            const userTenantId = (req as any).user?.tenantId;
            if (!userTenantId) return res.status(403).json({ error: 'TenantId não encontrado na sessão.' });

            const repo = getRepository(Unit);
            const units = await repo.whereEqualTo('tenantId', userTenantId).find();
            
            return res.json(units);
        } catch (error) {
            console.error('Erro ao listar unidades:', error);
            return res.status(500).json({ error: 'Erro ao buscar unidades' });
        }
    },

    // Criar unidade
    async create(req: Request, res: Response) {
        try {
            const userTenantId = (req as any).user?.tenantId;
            if (!userTenantId) return res.status(403).json({ error: 'TenantId não encontrado na sessão.' });

            const { nome, cnpj, endereco, gerenteId } = req.body;
            if (!nome) return res.status(400).json({ error: 'O nome da unidade é obrigatório.' });

            const repo = getRepository(Unit);
            
            // Verifica se já existe unidade com o mesmo nome na empresa
            const existing = await repo.whereEqualTo('tenantId', userTenantId).whereEqualTo('nome', nome).findOne();
            if (existing) return res.status(400).json({ error: 'Já existe uma unidade com este nome.' });

            const unit = new Unit();
            unit.tenantId = userTenantId;
            unit.nome = nome;
            unit.cnpj = cnpj;
            unit.endereco = endereco;
            unit.gerenteId = gerenteId;
            unit.status = 'ATIVA';
            unit.createdAt = new Date();
            unit.updatedAt = new Date();

            const saved = await repo.create(unit);
            return res.status(201).json(saved);
        } catch (error) {
            console.error('Erro ao criar unidade:', error);
            return res.status(500).json({ error: 'Erro ao criar unidade' });
        }
    },

    // Atualizar unidade
    async update(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const userTenantId = (req as any).user?.tenantId;
            const repo = getRepository(Unit);

            const unit = await repo.findById(id);
            if (!unit) return res.status(404).json({ error: 'Unidade não encontrada' });
            if (unit.tenantId !== userTenantId) return res.status(403).json({ error: 'Acesso negado.' });

            Object.assign(unit, req.body);
            unit.updatedAt = new Date();
            
            await repo.update(unit);
            return res.json(unit);
        } catch (error) {
            console.error('Erro ao atualizar unidade:', error);
            return res.status(500).json({ error: 'Erro ao atualizar unidade' });
        }
    },

    // Deletar unidade
    async delete(req: Request, res: Response) {
        try {
            const id = req.params.id as string;
            const userTenantId = (req as any).user?.tenantId;
            const repo = getRepository(Unit);

            const unit = await repo.findById(id);
            if (!unit) return res.status(404).json({ error: 'Unidade não encontrada' });
            if (unit.tenantId !== userTenantId) return res.status(403).json({ error: 'Acesso negado.' });

            await repo.delete(id);
            return res.status(204).send();
        } catch (error) {
            console.error('Erro ao excluir unidade:', error);
            return res.status(500).json({ error: 'Erro ao excluir unidade' });
        }
    }
};
