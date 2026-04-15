import express from 'express';
import { authenticateToken, findUserById, isSuperAdmin } from '../services/auth.service.js';
import { createTaskTalkRequest, listTaskTalkRequests, setTaskTalkStatus } from '../services/tasktalk.service.js';

const router = express.Router();

/**
 * POST /api/tasktalk/request
 * Tipos: activation | channel_setup
 */
router.post('/request', authenticateToken, (req, res) => {
  try {
    const { type, channelType, details, message } = req.body || {};
    const normalizedType = String(type || '').toLowerCase();
    const allowed = ['activation', 'channel_setup'];
    if (!allowed.includes(normalizedType)) {
      return res.status(400).json({ success: false, error: 'Tipo inválido' });
    }

    const request = createTaskTalkRequest({
      userId: req.user.id,
      type: normalizedType,
      channelType,
      details,
      message
    });

    res.json({ success: true, requestId: request.id, status: request.status });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/tasktalk/requests
 * Admin only
 */
router.get('/requests', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }
    const requests = listTaskTalkRequests();
    res.json({ success: true, requests });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/tasktalk/admin/set-status
 * Admin only
 */
router.post('/admin/set-status', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }

    const { userId, status, accountId, notes } = req.body || {};
    if (!userId || !status) {
      return res.status(400).json({ success: false, error: 'userId e status são obrigatórios' });
    }
    const updated = setTaskTalkStatus({ userId, status, accountId, notes });
    res.json({ success: true, user: updated });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

export default router;

