import { Request, Response, NextFunction } from 'express';

// Middleware simples: valida que o usuário enviou os dados do usuário no header
// O padrão do ecossistema usa localStorage no frontend + envio de user ID no header
export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const userId = req.headers['x-user-id'] as string;
    const userRole = req.headers['x-user-role'] as string;
    const userTenantId = req.headers['x-user-tenant-id'] as string;

    if (!userId || !userRole) {
        return res.status(401).json({ error: 'Acesso Negado: Sessão não encontrada.' });
    }

    // Injeta os dados do usuário na Request
    (req as any).user = {
        uid: userId,
        role: userRole,
        tenantId: userTenantId || null
    };

    next();
};

// Middleware para autorização de papéis (RBAC)
export const authorizeRoles = (...roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const user = (req as any).user;

        if (!user || !roles.includes(user.role)) {
            return res.status(403).json({ error: 'Acesso Proibido: Você não tem permissão para acessar este recurso.' });
        }
        next();
    };
};