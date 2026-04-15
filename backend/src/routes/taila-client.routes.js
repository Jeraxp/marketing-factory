/**
 * taila-client.routes.js
 * Rotas da TAILA CCM 1.0 CV (Concierge de Mentes Criativas - Client Version)
 * 
 * Endpoints autenticados para o chat dentro do app Taskdun Marketing PRO.
 * Requer Bearer token (JWT) em todas as rotas de chat.
 * 
 * @author TAILA ASI 2.0 SSM (CTO Taskdun)
 * @date 2026-02-07
 */

import express from 'express';
import { generateClientResponse, getWelcomeMessage, getStrategy } from '../services/taila-ccm-client.service.js';
import { authenticateToken } from '../services/auth.service.js';

const router = express.Router();

/**
 * POST /api/taila/client/chat
 * Envia mensagem para a Taila CCM Client e recebe resposta.
 * Requer autenticação (Bearer token).
 * 
 * Body: { messages: [{ role, content }], conversationId?: string }
 * Response: { success, reply, conversationId?, strategy }
 */
router.post('/chat', authenticateToken, async (req, res) => {
    try {
        const { messages, conversationId } = req.body;
        const user = req.user; // do JWT: { id, email, role, company_name }

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({
                success: false,
                error: 'Messages array é obrigatório'
            });
        }

        console.log(`🤖 [TAILA Client] Requisição de ${user.email}: ${messages.length} msg(s), conversationId: ${conversationId || 'nova'}`);

        const result = await generateClientResponse(messages, {
            conversationId,
            userId: user.id,
        });

        res.json(result);

    } catch (error) {
        console.error('❌ [TAILA Client] Erro /chat:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/taila/client/init
 * Retorna mensagem de boas-vindas personalizada com nome do usuário.
 * Requer autenticação.
 */
router.post('/init', authenticateToken, (req, res) => {
    try {
        const userName = req.body?.userName || req.user?.name || null;
        res.json(getWelcomeMessage(userName));
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/taila/client/health
 * Health check + info da estratégia ativa (público).
 */
router.get('/health', (req, res) => {
    const strategy = getStrategy();
    res.json({
        success: true,
        agent: 'TAILA CCM 1.0 CV (Client)',
        status: strategy?.openai?.configured ? 'online' : 'misconfigured',
        model: strategy?.openai?.model || 'unknown',
        strategy,
        timestamp: new Date().toISOString()
    });
});

export default router;
