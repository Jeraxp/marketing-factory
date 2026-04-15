import express from 'express';
import {
    registerUser,
    loginUser,
    findUserById,
    findUserByEmail,
    authenticateToken,
    createClientAccess,
    listUsers,
    isSuperAdmin,
    adminUpdateUser,
    adminResetUserPassword,
    adminDeleteUser,
    issueTokenForUser,
    updateOwnProfile
} from '../services/auth.service.js';

const router = express.Router();

/**
 * GET /api/auth/users
 * Lista todos os usuários (Para tela Time)
 */
router.get('/users', authenticateToken, (req, res) => {
    try {
        const requester = findUserById(req.user.id) || (req.user?.email ? findUserByEmail(req.user.email) : null);
        if (!requester) {
            return res.status(401).json({ success: false, error: 'Usuário inválido' });
        }

        const all = listUsers();
        const users = isSuperAdmin(requester)
            ? all
            : all.filter(u => (u.company_name || null) === (requester.company_name || null));

        res.json({ success: true, users });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/auth/register
 * Cadastro de Taskdunner (N2)
 */
router.post('/register', async (req, res) => {
    try {
        const {
            name,
            email,
            password,
            cpf_cnpj,
            company_name,
            phone,
            terms_accepted,
            terms_version
        } = req.body;

        // Validação básica (role e phone opcionais ou tratados no service)
        if (!name || !email || !password || !company_name) {
            return res.status(400).json({ success: false, error: 'Campos obrigatórios: name, email, password, company_name' });
        }
        if (terms_accepted !== true) {
            return res.status(400).json({ success: false, error: 'Aceite dos Termos de Uso é obrigatório' });
        }

        const forwardedFor = String(req.headers['x-forwarded-for'] || '')
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean)[0];

        const termsAcceptedIp = forwardedFor || req.socket?.remoteAddress || null;
        const termsAcceptedUserAgent = req.get('user-agent') || null;

        // Segurança (MVP): signup público sempre cria N2.
        // Criação de roles internos fica restrita ao script create_admin.js (ou endpoint dedicado futuramente).
        const result = await registerUser({
            name,
            email,
            password,
            cpf_cnpj,
            company_name,
            phone,
            role: 'taskdunner',
            terms_accepted: true,
            terms_version,
            terms_accepted_ip: termsAcceptedIp,
            terms_accepted_user_agent: termsAcceptedUserAgent
        });

        if (!result.success) {
            return res.status(400).json(result);
        }

        res.status(201).json(result);
    } catch (error) {
        console.error('Erro no registro:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/auth/admin/create-user
 * Criação de usuários por Superadmin (Taskdun HQ):
 * - criar agências (taskdunner)
 * - criar time interno (admin/colaborador)
 * - criar N3 (client) se quiser (opcional)
 */
router.post('/admin/create-user', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        if (!requester || !isSuperAdmin(requester)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const { name, email, password, cpf_cnpj, company_name, phone, role } = req.body || {};
        if (!name || !email || !password || !company_name || !role) {
            return res.status(400).json({ success: false, error: 'Campos obrigatórios: name, email, password, company_name, role' });
        }

        const result = await registerUser({ name, email, password, cpf_cnpj, company_name, phone, role });
        if (!result.success) return res.status(400).json(result);

        res.status(201).json(result);
    } catch (error) {
        console.error('Erro ao criar usuário (admin):', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/auth/admin/users/:id
 * Atualiza dados de um usuário (N2/N3/colaborador) por Super Admin
 */
router.put('/admin/users/:id', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        if (!requester || !isSuperAdmin(requester)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const targetUserId = req.params.id;
        const { name, email, phone, cpf_cnpj, company_name } = req.body || {};
        const result = adminUpdateUser(targetUserId, { name, email, phone, cpf_cnpj, company_name });

        if (!result.success) {
            return res.status(400).json(result);
        }

        res.json(result);
    } catch (error) {
        console.error('Erro ao atualizar usuário (admin):', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/auth/admin/users/:id/reset-password
 * Reseta senha de usuário por Super Admin.
 * Body opcional: { newPassword }
 */
router.post('/admin/users/:id/reset-password', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        if (!requester || !isSuperAdmin(requester)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const targetUserId = req.params.id;
        const result = await adminResetUserPassword(targetUserId, req.body?.newPassword || null);
        if (!result.success) {
            return res.status(400).json(result);
        }

        res.json(result);
    } catch (error) {
        console.error('Erro ao resetar senha (admin):', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * DELETE /api/auth/admin/users/:id
 * Exclui usuário por Super Admin
 */
router.delete('/admin/users/:id', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        if (!requester || !isSuperAdmin(requester)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const targetUserId = req.params.id;
        const result = adminDeleteUser(targetUserId, requester.id);
        if (!result.success) {
            const statusCode = result.error === 'Usuário não encontrado' ? 404 : 400;
            return res.status(statusCode).json(result);
        }

        res.json(result);
    } catch (error) {
        console.error('Erro ao excluir usuário (admin):', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/auth/admin/impersonate
 * Login as (N1 -> N2/N3): emite token do usuário alvo para suporte operacional.
 * Body: { userId }
 */
router.post('/admin/impersonate', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        if (!requester || !isSuperAdmin(requester)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const targetUserId = req.body?.userId;
        if (!targetUserId) {
            return res.status(400).json({ success: false, error: 'userId é obrigatório' });
        }

        const targetUser = findUserById(targetUserId);
        if (!targetUser) {
            return res.status(404).json({ success: false, error: 'Usuário alvo não encontrado' });
        }

        const token = issueTokenForUser(targetUser);
        const { password: _, leads_webhook_token: __, ...safeUser } = targetUser;

        res.json({
            success: true,
            token,
            user: safeUser,
            impersonatedBy: {
                id: requester.id,
                email: requester.email
            }
        });
    } catch (error) {
        console.error('Erro em impersonate (admin):', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/auth/login
 * Login de Usuário
 */
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email e senha são obrigatórios' });
        }

        const result = await loginUser(email, password);

        if (!result.success) {
            return res.status(401).json(result);
        }

        res.json(result);
    } catch (error) {
        console.error('Erro no login:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/auth/create-client-access
 * Cria credenciais para Cliente Final (N3)
 * Apenas N2 autenticado pode chamar
 */
router.post('/create-client-access', authenticateToken, async (req, res) => {
    try {
        const { clientId, clientName, email, password } = req.body;

        if (!clientId || !email || !password || !clientName) {
            return res.status(400).json({ success: false, error: 'Todos os campos são obrigatórios' });
        }

        // O dono é quem está logado (req.user)
        const result = await createClientAccess(req.user.id, { clientId, clientName, email, password });

        if (!result.success) {
            return res.status(400).json(result);
        }

        res.status(201).json(result);
    } catch (error) {
        console.error('Erro ao criar acesso cliente:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/auth/me
 * Retorna dados do usuário logado
 */
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const user = findUserById(req.user.id);
        if (!user && req.user?.auth_provider === 'auth0' && req.user?.email) {
            const byEmail = findUserByEmail(req.user.email);
            if (byEmail) {
                const { password: _password, leads_webhook_token: _token, ...safeByEmail } = byEmail;
                return res.json({ success: true, user: safeByEmail });
            }

            return res.json({
                success: true,
                user: {
                    id: req.user.id,
                    email: req.user.email,
                    name: req.user.name || req.user.email,
                    role: req.user.role || 'taskdunner',
                    company_name: req.user.company_name || null,
                    task_coins: 0,
                    plan: 'FREE'
                }
            });
        }

        if (!user) {
            return res.status(404).json({ success: false, error: 'Usuário não encontrado' });
        }

        const { password: _, leads_webhook_token: __, ...userWithoutPassword } = user;
        res.json({ success: true, user: userWithoutPassword });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/auth/me
 * Atualiza dados do próprio usuário logado.
 * Regras:
 * - CPF/CNPJ não pode ser alterado por este endpoint.
 * - Troca de senha requer current_password + new_password.
 */
router.put('/me', authenticateToken, async (req, res) => {
    try {
        const user = findUserById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, error: 'Usuário não encontrado' });
        }

        if (req.body?.cpf_cnpj !== undefined) {
            return res.status(400).json({ success: false, error: 'CPF/CNPJ não pode ser alterado nesta tela' });
        }

        const payload = {
            name: req.body?.name,
            email: req.body?.email,
            phone: req.body?.phone,
            company_name: req.body?.company_name,
            current_password: req.body?.current_password,
            new_password: req.body?.new_password
        };

        const result = await updateOwnProfile(user.id, payload);
        if (!result.success) {
            return res.status(400).json(result);
        }

        res.json(result);
    } catch (error) {
        console.error('Erro ao atualizar próprio perfil:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

export default router;
