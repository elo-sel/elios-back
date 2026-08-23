declare global {
    namespace Express {
        interface Request {
            user?: {
                uid: string;
                tenantId: string;
                role: 'PROPRIETARIO' | 'GERENTE_UNIDADE' | 'TECNICO' | 'AUXILIAR';
                email?: string;
            };
        }
    }
}