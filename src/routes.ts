import { Router } from 'express';
import multer from 'multer';
import { UserController } from './controllers/UserController.js';
import { TenantController } from './controllers/TenantController.js';
import { OrderController } from './controllers/OrderController.js';
import { UnitController } from './controllers/UnitController.js';
import { authMiddleware, authorizeRoles } from './middlewares/authMiddleware.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// --- SAÚDE ---
router.get('/health', (req, res) => {
    res.status(200).json({ status: 'online', timestamp: new Date() });
});

// --- AUTH (sem middleware — rota pública) ---
router.post('/login', UserController.login);

// --- USUÁRIOS ---
router.get('/users', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO'), UserController.index);
router.post('/users', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO', 'GERENTE_UNIDADE'), UserController.create);
router.put('/users/:id/change-password', authMiddleware, UserController.changePassword);
router.patch('/users/:id/heartbeat', UserController.heartbeat); // Sem auth — apenas telemetria
router.put('/users/:id', authMiddleware, UserController.update);
router.patch('/users/:id', authMiddleware, UserController.update);
router.post('/users/:id/reset-password', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO', 'GERENTE_UNIDADE'), UserController.resetPassword);
router.delete('/users/:id', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO'), UserController.delete);

// --- TENANTS / EMPRESAS (apenas CEO/SuperAdmin) ---
router.get('/tenants', authMiddleware, authorizeRoles('CEO'), TenantController.index);
router.post('/tenants', authMiddleware, authorizeRoles('CEO'), TenantController.create);
router.put('/tenants/:id', authMiddleware, authorizeRoles('CEO'), TenantController.update);
router.delete('/tenants/:id', authMiddleware, authorizeRoles('CEO'), TenantController.delete);

// --- UNIDADES / FILIAIS ---
router.get('/units', authMiddleware, UnitController.index); // Qualquer um da empresa pode listar (gerente, tech, proprietário)
router.post('/units', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO'), UnitController.create);
router.put('/units/:id', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO'), UnitController.update);
router.patch('/units/:id', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO'), UnitController.update);
router.delete('/units/:id', authMiddleware, authorizeRoles('CEO', 'PROPRIETARIO'), UnitController.delete);

// --- ORDENS DE SERVIÇO ---
router.use('/orders', authMiddleware);
router.post('/orders', authorizeRoles('GERENTE_UNIDADE', 'PROPRIETARIO'), upload.array('images', 5), new OrderController().criar);
router.patch('/orders/:id/status', authorizeRoles('TECNICO', 'AUXILIAR', 'PROPRIETARIO', 'GERENTE_UNIDADE'), upload.array('images', 5), new OrderController().alterarStatus);
router.get('/orders/:id', new OrderController().buscar);
router.get('/orders', new OrderController().listar);
router.get('/reports', authMiddleware, authorizeRoles('PROPRIETARIO'), new OrderController().relatorios);

export default router;
