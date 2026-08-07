import { OrderRepository } from '../repositories/OrderRepository.js';
import { Order } from '../models/Order.js';

export class OrderService {
    private orderRepository = new OrderRepository();

    async abrirChamado(dados: Omit<Order, 'id' | 'status' | 'createdAt' | 'protocolo'>): Promise<Order> {
        const timestamp = Date.now().toString().slice(-4);
        const protocolo = `CH-${new Date().getFullYear()}-${timestamp}`;

        return this.orderRepository.create({
            ...dados,
            protocolo,
            status: 'ABERTO',
            createdAt: new Date(),
            medias: dados.medias || []
        });
    }

    async atualizarStatus(id: string, novoStatus: 'EM_ANDAMENTO' | 'FINALIZADO' | 'PENDENTE', treatment?: { comments: string, medias: any[] }): Promise<Order> {
        const chamado = await this.orderRepository.findById(id);
        if (!chamado) throw new Error('Chamado não localizado.');

        chamado.status = novoStatus;
        if (novoStatus === 'FINALIZADO') chamado.closedAt = new Date();
        
        if (treatment) {
            chamado.treatment = treatment;
        }

        return this.orderRepository.update(chamado);
    }

    async listarPorEmpresa(tenantId: string): Promise<Order[]> {
        return this.orderRepository.findByTenant(tenantId);
    }

    async buscarPorId(id: string): Promise<Order | null> {
        return this.orderRepository.findById(id);
    }
}