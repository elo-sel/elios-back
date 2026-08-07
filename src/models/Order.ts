import { Collection } from 'fireorm';

export interface IMedia {
    provider: 'firebase' | 'cloudinary';
    url: string;
}

@Collection('orders')
export class Order {
    id!: string;
    protocolo!: string;
    tenantId!: string;
    unitId!: string;
    unidade!: string; // Nome da unidade (denormalizado)
    createdBy!: string;
    equipment!: string;
    description!: string;
    priority!: 'Baixa' | 'Média' | 'Alta';
    status!: 'ABERTO' | 'EM_ANDAMENTO' | 'FINALIZADO' | 'PENDENTE';
    medias: IMedia[] = [];
    treatment?: {
        comments: string;
        medias: IMedia[];
    };
    createdAt!: Date;
    closedAt?: Date | null;
}