import { Collection } from 'fireorm';

export interface IMedia {
    provider: 'firebase' | 'cloudinary';
    url: string;
}

export type OrderStatus = 'ABERTO' | 'EM_ANDAMENTO' | 'FINALIZADO' | 'PENDENTE';

export interface IOrderTimelineEvent {
    id: string;
    type: 'CREATED' | 'STATUS_CHANGED' | 'COMMENT' | 'ASSIGNED' | 'NOTIFICATION_LINK_OPENED';
    status?: OrderStatus;
    comments?: string;
    medias?: IMedia[];
    actorId?: string;
    actorName?: string;
    actorRole?: string;
    createdAt: Date;
}

@Collection('orders')
export class Order {
    id!: string;
    protocolo!: string;
    tenantId!: string;
    unitId!: string;
    unidade!: string;
    createdBy!: string;
    equipment!: string;
    description!: string;
    priority!: 'Baixa' | 'Média' | 'Alta';
    status!: OrderStatus;
    medias: IMedia[] = [];
    treatment?: { comments: string; medias: IMedia[] };
    timeline: IOrderTimelineEvent[] = [];
    assignedTechnicianId?: string;
    assignedAssistantId?: string;
    notificationLinks?: { phone: string; recipientId: string; recipientName: string; openedAt: Date }[];
    createdAt!: Date;
    startedAt?: Date | null;
    closedAt?: Date | null;
}
