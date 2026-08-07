import { Request, Response } from 'express';
import { OrderService } from '../services/OrderService.js';
import { MediaService } from '../services/MediaService.js';
import { IMedia } from '../models/Order.js';

export class OrderController {
    private orderService = new OrderService();
    private mediaService = new MediaService();

    criar = async (req: Request, res: Response): Promise<void> => {
        try {
            const { tenantId, unitId, unidade, createdBy, equipment, description, priority } = req.body;
            const files = req.files as Express.Multer.File[];
            let mediasAcumuladas: IMedia[] = [];

            if (files && files.length > 0) {
                for (const file of files) {
                    const links = await this.mediaService.uploadEvidencia(file, tenantId);
                    mediasAcumuladas.push(...links);
                }
            }

            const chamado = await this.orderService.abrirChamado({
                tenantId, unitId, unidade, createdBy, equipment, description, priority, medias: mediasAcumuladas
            });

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

            // Lida com imagens do treatment, se houver
            const files = req.files as Express.Multer.File[];
            let mediasAcumuladas: IMedia[] = [];

            const tenantId = (req as any).user?.tenantId;

            if (files && files.length > 0 && tenantId) {
                for (const file of files) {
                    const links = await this.mediaService.uploadEvidencia(file, tenantId);
                    mediasAcumuladas.push(...links);
                }
            }

            let treatment = undefined;
            if (comments || mediasAcumuladas.length > 0) {
                treatment = {
                    comments: comments || '',
                    medias: mediasAcumuladas
                };
            }

            // CORREÇÃO (Linha 60): Adicionado 'as string' para garantir o tipo
            const atualizado = await this.orderService.atualizarStatus(id as string, status, treatment);
            res.status(200).json(atualizado);
        } catch (error: any) {
            console.error('Erro ao atualizar status:', error);
            res.status(400).json({ error: error.message });
        }
    };

    listar = async (req: Request, res: Response): Promise<void> => {
        try {
            // CORREÇÃO (Linha 70): Adicionado '(req as any)'
            const tenantId = (req as any).user?.tenantId;
            if (!tenantId) throw new Error('Tenant não informado.');
            const chamados = await this.orderService.listarPorEmpresa(tenantId);
            res.status(200).json(chamados);
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    };

    buscar = async (req: Request, res: Response): Promise<void> => {
        try {
            const { id } = req.params;
            // CORREÇÃO (Linha 82): Adicionado 'as string'
            const chamado = await this.orderService.buscarPorId(id as string);
            if (!chamado) {
                res.status(404).json({ error: 'Chamado não encontrado.' });
                return;
            }
            res.status(200).json(chamado);
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    };
}