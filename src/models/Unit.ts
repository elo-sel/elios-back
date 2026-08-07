import { Collection } from 'fireorm';

@Collection('units')
export class Unit {
    id!: string;
    tenantId!: string;
    nome!: string;
    cnpj?: string;
    endereco?: string;
    gerenteId?: string; // (Opcional) Referência a um usuário GERENTE_UNIDADE
    status!: 'ATIVA' | 'INATIVA';
    createdAt!: Date;
    updatedAt!: Date;
}
