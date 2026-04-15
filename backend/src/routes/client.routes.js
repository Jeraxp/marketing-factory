import express from 'express';
import { saveClient } from '../services/storage.service.js';
import { authenticateToken, findUserById } from '../services/auth.service.js';

const router = express.Router();

/**
 * POST /api/client/create
 * Wrapper para salvar cliente (manter compatibilidade com frontend Client.tsx)
 */
router.post('/create', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        const clientData = {
            ...(req.body || {}),
            owner_id: requester?.id,
            owner_company_name: requester?.company_name || null
        };

        const result = await saveClient(clientData);
        res.json({ success: true, clientId: result.clientId, message: 'Cliente criado com sucesso' });
    } catch (error) {
        console.error('Erro ao criar cliente:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

export default router;
