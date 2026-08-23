import { Collection } from 'fireorm';

@Collection('users')
export class User {
    id!: string;
    name!: string;
    email!: string;
    password!: string;
    role!: string;        // 'CEO', 'PROPRIETARIO', 'GERENTE_UNIDADE', 'TECNICO', 'AUXILIAR'
    accessLevel!: string; // 'Admin', 'Gerencial', 'Operacional'
    phone!: string;      // Telefone celular em formato internacional/E.164
    whatsappOptIn?: boolean;
    mustChangePassword?: boolean;
    tenantId?: string;    // ID da empresa/tenant à qual o usuário pertence
    lastAccess?: string;
    accessCount?: number;
    totalTimeOnline?: number;
}
