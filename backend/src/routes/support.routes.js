import express from 'express';
import { authenticateToken, findUserById } from '../services/auth.service.js';
import {
  listSupportTickets,
  createSupportTicket,
  addSupportInteraction,
  updateSupportTicketStatus
} from '../services/support.service.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/tickets', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = listSupportTickets(requester);
    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/tickets', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = createSupportTicket({
      requester,
      demand: req.body?.demand,
      occurredAt: req.body?.occurredAt,
      bestContactTime: req.body?.bestContactTime
    });
    if (!result.success) {
      return res.status(400).json(result);
    }

    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/tickets/:id/interactions', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = addSupportInteraction({
      requester,
      ticketId: req.params.id,
      message: req.body?.message
    });
    if (!result.success) {
      const statusCode = result.error === 'Ticket não encontrado' ? 404 : 400;
      return res.status(statusCode).json(result);
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

router.patch('/tickets/:id/status', (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester) {
      return res.status(401).json({ success: false, error: 'Usuário inválido' });
    }

    const result = updateSupportTicketStatus({
      requester,
      ticketId: req.params.id,
      status: req.body?.status
    });

    if (!result.success) {
      const statusCode = result.error === 'Ticket não encontrado' ? 404 : 400;
      return res.status(statusCode).json(result);
    }

    return res.json(result);
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
