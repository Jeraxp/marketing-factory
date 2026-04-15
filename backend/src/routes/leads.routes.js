import express from 'express';
import { authenticateToken, findUserById, findUserByLeadsWebhookToken } from '../services/auth.service.js';
import {
  addTaskLeadInteraction,
  ingestLeadFromTypebotWebhook,
  listTaskLeads,
  updateTaskLeadStatus
} from '../services/leads.service.js';

const router = express.Router();

router.post('/typebot/webhook', async (req, res) => {
  try {
    const incomingToken = String(
      req.headers['x-taskdun-webhook-token'] ||
      req.headers['x-webhook-token'] ||
      req.query?.token ||
      req.body?.token ||
      ''
    ).trim();

    if (!incomingToken) {
      return res.status(401).json({ success: false, error: 'Acesso negado: Token não fornecido' });
    }

    const globalToken = String(
      process.env.TYPEBOT_LEADS_WEBHOOK_TOKEN || process.env.LEADS_WEBHOOK_TOKEN || ''
    ).trim();

    const ownerFromToken = findUserByLeadsWebhookToken(incomingToken);
    const isGlobalToken = Boolean(globalToken) && incomingToken === globalToken;

    if (!ownerFromToken && !isGlobalToken) {
      return res.status(401).json({ success: false, error: 'Token inválido' });
    }

    const ownerRole = String(ownerFromToken?.role || '').toLowerCase();
    const ownerScope = ownerFromToken && ownerRole === 'taskdunner'
      ? {
        ownerUserId: ownerFromToken.id,
        ownerCompanyName: ownerFromToken.company_name || null
      }
      : {
        ownerUserId: req.body?.ownerUserId || null,
        ownerCompanyName: req.body?.ownerCompanyName || req.body?.company_name || null
      };

    const result = await ingestLeadFromTypebotWebhook(req.body || {}, ownerScope);

    if (!result.success && result.error === 'WhatsApp é obrigatório') {
      return res.json({ success: true, captured: false, reason: 'missing_whatsapp' });
    }

    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.use(authenticateToken);

router.get('/', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = listTaskLeads(requester);
    if (!result.success) {
      return res.status(403).json(result);
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.patch('/:id/status', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = updateTaskLeadStatus({
      requester,
      leadId: req.params.id,
      status: req.body?.status
    });

    if (!result.success) {
      const statusCode = result.error === 'Lead não encontrado' ? 404 : (result.error === 'Acesso negado' ? 403 : 400);
      return res.status(statusCode).json(result);
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/:id/interactions', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = addTaskLeadInteraction({
      requester,
      leadId: req.params.id,
      message: req.body?.message
    });

    if (!result.success) {
      const statusCode = result.error === 'Lead não encontrado' ? 404 : (result.error === 'Acesso negado' ? 403 : 400);
      return res.status(statusCode).json(result);
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
