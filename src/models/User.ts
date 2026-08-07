import { Collection } from 'fireorm';

@Collection('users')
export class User {
    id!: string;
    name!: string;
    email!: string;
    password!: string;
    role!: string;        // 'CEO' (superadmin), 'PROPRIETARIO', 'GERENTE_UNIDADE', 'TECNICO'
    accessLevel!: string; // 'Admin', 'Operacional'
    mustChangePassword?: boolean;
    tenantId?: string;    // ID da empresa/tenant à qual o usuário pertence
    lastAccess?: string;
    accessCount?: number;
    totalTimeOnline?: number;
}
