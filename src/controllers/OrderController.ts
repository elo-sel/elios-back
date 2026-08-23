import { Request, Response } from 'express';
import { getRepository } from 'fireorm';
import { Order, IMedia } from '../models/Order.js';
import { User } from '../models/User.js';
import { OrderService } from '../services/OrderService.js';
import { MediaService } from '../services/MediaService.js';

export class OrderController {
    private orderService = new OrderService();
    private mediaService = new MediaService();

    criar = async (req: Request, res: Response): Promise<void> => {
        try {
            const { tenantId, unitId, unidade, createdBy, equipment, description, priority } = req.body;
            const files = req.files as Express.Multer.File[];
            const mediasAcumuladas: IMedia[] = [];
            if (files?.length && tenantId) {
                for (const file of files) mediasAcumuladas.push(...await this.mediaService.uploadEvidencia(file, tenantId));
            }
            const actor = (req as any).user || { id: createdBy, role: 'PROPRIETARIO' };
            const chamado = await this.orderService.abrirChamado({
                tenantId, unitId, unidade, createdBy, equipment, description, priority, medias: mediasAcumuladas
            }, actor);
            res.status(201).json(chamado);
        } catch (error: any) {
            console.error('Erro detalhado no backend ao criar chamado:', error);
            res.status(400).json({ error: error.message || 'Erro ao criar chamado' });
        }
    };

    alterarStatus = async (req: Request, res: Response): Promise<void> => {
        try {
            const { id } = req.params;
            const { status, comments } = req.body;
            const files = req.files as Express.Multer.File[];
            const tenantId = (req as any).user?.tenantId;
            const mediasAcumuladas: IMedia[] = [];
            if (files?.length && tenantId) {
                for (const file of files) mediasAcumuladas.push(...await this.mediaService.uploadEvidencia(file, tenantId));
            }
            const treatment = comments || mediasAcumuladas.length ? { comments: comments || '', medias: mediasAcumuladas } : undefined;
            const atualizado = await this.orderService.atualizarStatus(id as string, status, treatment, (req as any).user || {});
            res.status(200).json(atualizado);
        } catch (error: any) {
            console.error('Erro ao atualizar status:', error);
            res.status(400).json({ error: error.message });
        }
    };

    atribuir = async (req: Request, res: Response): Promise<void> => {
        try {
            const atualizado = await this.orderService.atribuir(req.params.id as string, req.body, (req as any).user || {});
            res.status(200).json(atualizado);
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    };

    listar = async (req: Request, res: Response): Promise<void> => {
        try {
            const tenantId = (req as any).user?.tenantId;
            if (!tenantId) throw new Error('Tenant não informado.');
            res.status(200).json(await this.orderService.listarPorEmpresa(tenantId));
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    };

    buscar = async (req: Request, res: Response): Promise<void> => {
        try {
            const chamado = await this.orderService.buscarPorId(req.params.id as string);
            if (!chamado) { res.status(404).json({ error: 'Chamado não encontrado.' }); return; }
            res.status(200).json(chamado);
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    };

    relatorios = async (req: Request, res: Response): Promise<void> => {
        try {
            const tenantId = (req as any).user?.tenantId;
            if (!tenantId) { res.status(403).json({ error: 'Tenant não informado.' }); return; }
            const inicio = req.query.startDate ? new Date(String(req.query.startDate)) : null;
            const fim = req.query.endDate ? new Date(`${String(req.query.endDate)}T23:59:59`) : null;
            const orders = (await this.orderService.listarPorEmpresa(tenantId)).filter(order => {
                const created = new Date(order.createdAt);
                return (!inicio || created >= inicio) && (!fim || created <= fim);
            });
            const countBy = (key: 'unidade' | 'equipment' | 'priority' | 'status') => orders.reduce((acc: Record<string, number>, item: any) => {
                const value = item[key] || 'Não informado'; acc[value] = (acc[value] || 0) + 1; return acc;
            }, {});
            const durations = orders.filter(order => order.startedAt).map(order => new Date(order.startedAt as Date).getTime() - new Date(order.createdAt).getTime());
            const resolution = orders.filter(order => order.closedAt).map(order => new Date(order.closedAt as Date).getTime() - new Date(order.createdAt).getTime());
            const media = (values: number[]) => values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length / 60000) : 0;
            const users = await getRepository(User).whereEqualTo('tenantId', tenantId).find();
            const names = new Map(users.map(user => [user.id, user.name]));
            const byTechnician = orders.reduce((acc: Record<string, number>, item) => { const key = names.get(item.assignedTechnicianId || '') || 'Não atribuído'; acc[key] = (acc[key] || 0) + 1; return acc; }, {});
            const byAssistant = orders.reduce((acc: Record<string, number>, item) => { const key = names.get(item.assignedAssistantId || '') || 'Não atribuído'; acc[key] = (acc[key] || 0) + 1; return acc; }, {});
            res.json({ total: orders.length, byUnit: countBy('unidade'), byEquipment: countBy('equipment'), byPriority: countBy('priority'), byStatus: countBy('status'), byTechnician, byAssistant, averageMinutesToStart: media(durations), averageMinutesToResolve: media(resolution), pending: orders.filter(o => o.status !== 'FINALIZADO').length, orders });
        } catch (error: any) {
            res.status(500).json({ error: error.message || 'Erro ao gerar relatório' });
        }
    };
}
