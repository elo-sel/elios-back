import { Order, IOrderTimelineEvent, OrderStatus } from '../models/Order.js';
import { OrderRepository } from '../repositories/OrderRepository.js';

export interface IOrderActor {
    id?: string;
    name?: string;
    role?: string;
}

const processamento_evento = (type: IOrderTimelineEvent['type'], actor: IOrderActor, extra: Partial<IOrderTimelineEvent> = {}): IOrderTimelineEvent => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    createdAt: new Date(),
    ...extra
});

export class OrderService {
    private orderRepository = new OrderRepository();

    async abrirChamado(dados: Omit<Order, 'id' | 'status' | 'createdAt' | 'protocolo' | 'timeline'>, actor: IOrderActor): Promise<Order> {
        const timestamp = Date.now().toString().slice(-4);
        const protocolo = `CH-${new Date().getFullYear()}-${timestamp}`;
        const ordem = {
            ...dados,
            protocolo,
            status: 'ABERTO' as const,
            createdAt: new Date(),
            medias: dados.medias || [],
            timeline: [processamento_evento('CREATED', actor, { status: 'ABERTO', comments: 'Chamado aberto na plataforma.' })]
        };
        return this.orderRepository.create(ordem);
    }

    async atualizarStatus(id: string, novoStatus: OrderStatus, treatment: { comments: string, medias: any[] } | undefined, actor: IOrderActor): Promise<Order> {
        const chamado = await this.orderRepository.findById(id);
        if (!chamado) throw new Error('Chamado não localizado.');
        chamado.status = novoStatus;
        if (novoStatus === 'EM_ANDAMENTO' && !chamado.startedAt) chamado.startedAt = new Date();
        if (novoStatus === 'FINALIZADO') chamado.closedAt = new Date();
        if (treatment) chamado.treatment = treatment;
        chamado.timeline = chamado.timeline || [];
        chamado.timeline.push(processamento_evento(treatment ? 'COMMENT' : 'STATUS_CHANGED', actor, {
            status: novoStatus,
            comments: treatment?.comments,
            medias: treatment?.medias
        }));
        return this.orderRepository.update(chamado);
    }

    async atribuir(id: string, assignment: { assignedTechnicianId?: string; assignedAssistantId?: string }, actor: IOrderActor): Promise<Order> {
        const chamado = await this.orderRepository.findById(id);
        if (!chamado) throw new Error('Chamado não localizado.');
        chamado.assignedTechnicianId = assignment.assignedTechnicianId;
        chamado.assignedAssistantId = assignment.assignedAssistantId;
        chamado.timeline = chamado.timeline || [];
        chamado.timeline.push(processamento_evento('ASSIGNED', actor, {
            comments: 'Responsáveis operacionais atualizados.'
        }));
        return this.orderRepository.update(chamado);
    }

    async listarPorEmpresa(tenantId: string): Promise<Order[]> {
        return this.orderRepository.findByTenant(tenantId);
    }

    async buscarPorId(id: string): Promise<Order | null> {
        return this.orderRepository.findById(id);
    }
}
