import express from 'express';
import {
    saveClient,
    loadClient,
    listClients,
    listClientsForRequester,
    updateClient,
    deleteClient,
    exportClientData,
    getSystemStats,
    canRequesterAccessClient,
    saveTypebotAvatarFromBase64
} from '../services/storage.service.js';
import { authenticateToken, findUserById } from '../services/auth.service.js';

const router = express.Router();

/**
 * POST /api/storage/clients
 * Salvar novo cliente
 */
router.post('/clients', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        const clientData = {
            ...(req.body || {}),
            owner_id: (req.body && req.body.owner_id) ? req.body.owner_id : requester?.id,
            owner_company_name: requester?.company_name || null
        };
        const result = await saveClient(clientData);
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/storage/clients/:id
 * Carregar cliente específico
 */
router.get('/clients/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await loadClient(id);

        if (!result.success) {
            return res.status(404).json(result);
        }

        const requester = findUserById(req.user.id);
        if (requester && !canRequesterAccessClient(requester, result.client)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/storage/clients
 * Listar todos os clientes
 */
router.get('/clients', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        const result = requester ? await listClientsForRequester(requester) : await listClients();
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/storage/clients/:id
 * Atualizar cliente
 */
router.put('/clients/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        const requester = findUserById(req.user.id);
        const existing = await loadClient(id);
        if (!existing.success) {
            return res.status(404).json(existing);
        }
        if (requester && !canRequesterAccessClient(requester, existing.client)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const result = await updateClient(id, updates);
        if (!result?.success) {
            return res.status(400).json(result);
        }
        res.json(result);
    } catch (error) {
        const message = String(error?.message || 'Erro ao atualizar cliente');
        const isValidationError =
            message.includes('Domínio inválido') ||
            message.includes('Domínio personalizado já está em uso');
        res.status(isValidationError ? 400 : 500).json({ success: false, error: message });
    }
});

/**
 * DELETE /api/storage/clients/:id
 * Deletar cliente (LGPD - Direito ao esquecimento)
 */
router.delete('/clients/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const requester = findUserById(req.user.id);
        const existing = await loadClient(id);
        if (!existing.success) {
            return res.status(404).json(existing);
        }
        if (requester && !canRequesterAccessClient(requester, existing.client)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const result = await deleteClient(id);

        if (!result.success) {
            return res.status(404).json(result);
        }

        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/storage/clients/:id/export
 * Exportar dados do cliente (LGPD - Portabilidade)
 */
router.get('/clients/:id/export', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { format = 'json' } = req.query;

        const requester = findUserById(req.user.id);
        const existing = await loadClient(id);
        if (!existing.success) {
            return res.status(404).json(existing);
        }
        if (requester && !canRequesterAccessClient(requester, existing.client)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const result = await exportClientData(id, format);

        if (!result.success) {
            return res.status(404).json(result);
        }

        // Enviar arquivo para download
        res.download(result.exportPath);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/storage/stats
 * Estatísticas do sistema
 */
router.get('/stats', authenticateToken, async (req, res) => {
    try {
        const result = await getSystemStats();
        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/storage/clients/:id/typebot-avatar
 * Upload de avatar do Typebot (base64 data URL) para cliente específico
 */
router.post('/clients/:id/typebot-avatar', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const requester = findUserById(req.user.id);
        const existing = await loadClient(id);
        if (!existing.success) {
            return res.status(404).json(existing);
        }
        if (requester && !canRequesterAccessClient(requester, existing.client)) {
            return res.status(403).json({ success: false, error: 'Acesso negado' });
        }

        const dataBase64 = req.body?.dataBase64;
        const filename = req.body?.filename || 'avatar';
        const saved = saveTypebotAvatarFromBase64({
            clientId: id,
            dataBase64,
            filename
        });

        if (!saved.success) {
            return res.status(400).json(saved);
        }

        return res.json(saved);
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
});

export default router;
