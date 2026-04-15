/**
 * taila.routes.js
 * Rotas da TAILA CCM 1.0 SV (Concierge de Mentes Criativas - Site Version)
 * 
 * Endpoints para o chat do site taskdun.com.br e tela de login do Marketing PRO.
 * 
 * @author TAILA ASI 2.0 SSM (CTO Taskdun)
 * @date 2026-02-06
 */

import express from 'express';
import { generateCCMResponse, getWelcomeMessage, getStrategy } from '../services/taila-ccm.service.js';
import { ingestLeadFromTailaChat } from '../services/leads.service.js';

const router = express.Router();

/**
 * POST /api/taila/chat
 * Envia mensagem para a Taila CCM e recebe resposta.
 * 
 * Body: { messages: [{ role, content }], conversationId?: string }
 * Response: { success, reply, conversationId?, strategy }
 */
router.post('/chat', async (req, res) => {
    try {
        const { messages, conversationId, context } = req.body;

        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({
                success: false,
                error: 'Messages array é obrigatório'
            });
        }

        console.log(`🤖 [TAILA CCM] Requisição: ${messages.length} msg(s), conversationId: ${conversationId || 'nova'}`);

        const result = await generateCCMResponse(messages, {
            conversationId,
            ...context,
        });

        try {
            await ingestLeadFromTailaChat({
                sessionId: context?.sessionId || req.body?.sessionId || null,
                conversationId: result?.conversationId || conversationId || null,
                messages,
                context
            });
        } catch (leadError) {
            console.warn(`⚠️ [TAILA CCM] Falha ao registrar lead: ${leadError.message}`);
        }

        res.json(result);

    } catch (error) {
        console.error('❌ [TAILA CCM] Erro /chat:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/taila/init
 * Retorna mensagem de boas-vindas.
 */
router.post('/init', (req, res) => {
    try {
        res.json(getWelcomeMessage());
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/taila/health
 * Health check + info da estratégia ativa.
 */
router.get('/health', (req, res) => {
    const strategy = getStrategy();
    res.json({
        success: true,
        agent: 'TAILA CCM 1.0 SV',
        status: strategy?.openai?.configured ? 'online' : 'misconfigured',
        model: strategy?.openai?.model || 'unknown',
        strategy,
        timestamp: new Date().toISOString()
    });
});

export default router;
