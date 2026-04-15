import express from 'express';
import { authenticateToken, findUserById, isSuperAdmin } from '../services/auth.service.js';
import { canRequesterAccessClient, listClientsForRequester, loadClient } from '../services/storage.service.js';
import {
    getTypebotTheme,
    updateTypebotTheme,
    getThemePresets,
    applyThemePreset
} from '../services/typebot-theme.service.js';

const router = express.Router();

function extractTypebotIdFromClient(client) {
    return String(client?.outputs?.chatbot?.metadata?.typebot?.typebotId || '').trim();
}

function normalizeClientId(rawClientId) {
    const value = String(rawClientId || '').trim();
    return value || null;
}

function normalizeTypebotId(rawTypebotId) {
    return String(rawTypebotId || '').trim();
}

async function canManageTypebotForRequester({ requester, typebotId, clientId }) {
    if (!requester) {
        return { allowed: false, status: 401, error: 'Usuário não encontrado' };
    }

    if (isSuperAdmin(requester)) {
        return { allowed: true };
    }

    const normalizedTypebotId = normalizeTypebotId(typebotId);
    if (!normalizedTypebotId) {
        return { allowed: false, status: 400, error: 'typebotId inválido' };
    }

    const preferredClientId = normalizeClientId(clientId);
    if (preferredClientId) {
        const loaded = await loadClient(preferredClientId);
        if (!loaded?.success || !loaded?.client) {
            return { allowed: false, status: 404, error: 'Cliente não encontrado' };
        }

        if (!canRequesterAccessClient(requester, loaded.client)) {
            return { allowed: false, status: 403, error: 'Acesso negado' };
        }

        const linkedTypebotId = extractTypebotIdFromClient(loaded.client);
        if (!linkedTypebotId || linkedTypebotId !== normalizedTypebotId) {
            return { allowed: false, status: 403, error: 'Typebot não vinculado a este cliente' };
        }

        return { allowed: true };
    }

    // Fallback: procura o typebot dentro da carteira do requester
    const scoped = await listClientsForRequester(requester);
    const clientSummaries = Array.isArray(scoped?.clients) ? scoped.clients : [];

    for (const summary of clientSummaries) {
        const loaded = await loadClient(summary?.id);
        if (!loaded?.success || !loaded?.client) continue;
        if (!canRequesterAccessClient(requester, loaded.client)) continue;

        const linkedTypebotId = extractTypebotIdFromClient(loaded.client);
        if (linkedTypebotId && linkedTypebotId === normalizedTypebotId) {
            return { allowed: true };
        }
    }

    return { allowed: false, status: 403, error: 'Acesso negado para este Typebot' };
}

/**
 * GET /api/typebot/theme/presets
 * Get available theme presets
 */
router.get('/theme/presets', (req, res) => {
    try {
        const result = getThemePresets();
        res.json(result);
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/typebot/theme/:typebotId
 * Get current theme for a TypeBot
 */
router.get('/theme/:typebotId', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        const permission = await canManageTypebotForRequester({
            requester,
            typebotId: req.params.typebotId,
            clientId: req.query?.clientId
        });
        if (!permission.allowed) {
            return res.status(permission.status || 403).json({ success: false, error: permission.error || 'Acesso negado' });
        }

        const result = await getTypebotTheme(req.params.typebotId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

/**
 * PUT /api/typebot/theme/:typebotId
 * Update theme for a TypeBot (owner or admin)
 */
router.put('/theme/:typebotId', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        const { clientId: bodyClientId, ...themePayload } = req.body || {};
        const permission = await canManageTypebotForRequester({
            requester,
            typebotId: req.params.typebotId,
            clientId: bodyClientId || req.query?.clientId
        });
        if (!permission.allowed) {
            return res.status(permission.status || 403).json({ success: false, error: permission.error || 'Acesso negado' });
        }

        const result = await updateTypebotTheme(req.params.typebotId, themePayload);
        res.json(result);
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/typebot/theme/:typebotId/apply-preset
 * Apply preset theme to TypeBot (owner or admin)
 */
router.post('/theme/:typebotId/apply-preset', authenticateToken, async (req, res) => {
    try {
        const requester = findUserById(req.user.id);
        const { clientId: bodyClientId } = req.body || {};
        const permission = await canManageTypebotForRequester({
            requester,
            typebotId: req.params.typebotId,
            clientId: bodyClientId || req.query?.clientId
        });
        if (!permission.allowed) {
            return res.status(permission.status || 403).json({ success: false, error: permission.error || 'Acesso negado' });
        }

        const { presetId } = req.body;
        if (!presetId) {
            return res.status(400).json({ success: false, error: 'presetId required' });
        }

        const result = await applyThemePreset(req.params.typebotId, presetId);
        res.json(result);
    } catch (error) {
        res.status(400).json({ success: false, error: error.message });
    }
});

export default router;
