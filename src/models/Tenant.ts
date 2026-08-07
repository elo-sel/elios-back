import { Collection } from 'fireorm';

@Collection('tenants')
export class Tenant {
    id!: string;
    empresa!: string;     // Nome da empresa
    cnpj!: string;
    email!: string;
    telefone?: string;
    plano!: string;       // 'POC' | 'Start' | 'Pro' | 'Enterprise'
    status!: string;      // 'ATIVO' | 'BLOQUEADO' | 'PENDENTE'
    usuariosCount!: number;
    diasValidade?: number;
    validUntil?: Date;
    createdAt!: Date;
    enterpriseUserLimit?: number;
    dataAniversario?: string;
    brandLogoUrl?: string;
    brandPrimaryColor?: string;
}
