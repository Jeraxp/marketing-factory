import express from 'express';
import { authenticateToken, findUserByEmail, findUserById } from '../services/auth.service.js';
import { canRequesterAccessClient, loadClient, updateClient } from '../services/storage.service.js';
import {
    addMetaKnowledgeDocumentsForClient,
    addMetaMemoryEntryForClient,
    buildMetaAnalystReportForClient,
    buildMetaAnalystSummaryForClient,
    buildMetaOAuthUrlForClient,
    connectMetaForClient,
    createMetaCampaignForClient,
    disconnectMetaForClient,
    exchangeMetaOAuthCodeForClient,
    getMetaConnectionForClient,
    getMetaInsightsSyncStatusForClient,
    getMetaModuleHealth,
    listMetaAdAccountsForClient,
    listMetaCampaignsForClient,
    listMetaInsightsForClient,
    listMetaMemoryForClient,
    listNormalizedMetaMetricsForClient,
    launchMetaCampaignForClient,
    syncMetaInsightsForClient,
    searchMetaMemoryForClient
} from '../services/meta-ads.service.js';
import { previewMetaLaunchPayload } from '../services/tasklauncher.service.js';

const router = express.Router();

function parseInteger(value, fallback, { min = 1, max = 1000 } = {}) {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
}

function parseFloatValue(value, fallback) {
    const parsed = Number.parseFloat(String(value ?? ''));
    return Number.isFinite(parsed) ? parsed : fallback;
}

function parseBoolean(value, fallback = false) {
    if (value === undefined || value === null || value === '') return fallback;
    const normalized = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'n', 'off'].includes(normalized)) return false;
    return fallback;
}

function parseCsv(value) {
    if (value === undefined || value === null) return [];
    return String(value)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
}

function sendServiceError(res, error) {
    const statusCode = Number.parseInt(String(error?.status || 500), 10) || 500;
    return res.status(statusCode).json({
        success: false,
        error: error?.message || 'Erro interno',
        ...(error?.details ? { details: error.details } : {})
    });
}

function resolveRequester(req) {
    if (req.user?.id) {
        const localById = findUserById(req.user.id);
        if (localById) return localById;
    }

    if (req.user?.email) {
        const localByEmail = findUserByEmail(req.user.email);
        if (localByEmail) return localByEmail;
    }

    return null;
}

function ensureClientAccess(req, res) {
    const requester = resolveRequester(req);
    if (!requester) {
        res.status(401).json({ success: false, error: 'Usuário inválido' });
        return null;
    }

    const { clientId } = req.params;
    const loaded = loadClient(clientId);
    if (!loaded.success || !loaded.client) {
        res.status(404).json({ success: false, error: 'Cliente não encontrado' });
        return null;
    }

    if (!canRequesterAccessClient(requester, loaded.client)) {
        res.status(403).json({ success: false, error: 'Acesso negado' });
        return null;
    }

    return { requester, client: loaded.client };
}

router.use(authenticateToken);

router.get('/health', (req, res) => {
    try {
        const health = getMetaModuleHealth();
        return res.json(health);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/connection', (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = getMetaConnectionForClient(req.params.clientId);
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/oauth/url', (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const scopes = parseCsv(req.query?.scopes);
        const result = buildMetaOAuthUrlForClient(req.params.clientId, {
            redirectUri: req.query?.redirectUri,
            state: req.query?.state,
            scopes: scopes.length > 0 ? scopes : null
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/oauth/exchange', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await exchangeMetaOAuthCodeForClient(req.params.clientId, {
            code: req.body?.code,
            redirectUri: req.body?.redirectUri,
            adAccountId: req.body?.adAccountId,
            businessId: req.body?.businessId,
            pixelId: req.body?.pixelId,
            appId: req.body?.appId,
            systemUserId: req.body?.systemUserId
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/connect', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await connectMetaForClient({
            clientId: req.params.clientId,
            accessToken: req.body?.accessToken,
            adAccountId: req.body?.adAccountId,
            businessId: req.body?.businessId,
            pixelId: req.body?.pixelId,
            appId: req.body?.appId,
            systemUserId: req.body?.systemUserId
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.delete('/clients/:clientId/connection', (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = disconnectMetaForClient(req.params.clientId);
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/adaccounts', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await listMetaAdAccountsForClient(req.params.clientId, {
            limit: parseInteger(req.query?.limit, 25, { min: 1, max: 200 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/campaigns', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await listMetaCampaignsForClient(req.params.clientId, {
            adAccountId: req.query?.adAccountId,
            fields: req.query?.fields,
            limit: parseInteger(req.query?.limit, 50, { min: 1, max: 200 }),
            effectiveStatus: parseCsv(req.query?.effectiveStatus)
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/campaigns', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await createMetaCampaignForClient(req.params.clientId, req.body || {});
        return res.status(201).json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/launch', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const currentStatus = String(scoped.client?.campaign_state?.status || '').toLowerCase();
        if (currentStatus !== 'aprovada') {
            return res.status(409).json({
                success: false,
                error: 'A campanha precisa estar aprovada antes do lançamento.',
                code: 'CAMPAIGN_NOT_APPROVED'
            });
        }

        const result = await launchMetaCampaignForClient(req.params.clientId, req.body || {});
        const payload = req.body || {};
        await updateClient(req.params.clientId, {
            campaign_state: {
                status: 'lancada',
                launched_at: new Date().toISOString()
            },
            media_plan: {
                channel: 'meta',
                ...(Array.isArray(payload.selectedCreativeIds) ? { selected_creative_ids: payload.selectedCreativeIds } : {}),
                landing_url: payload.landingUrl || scoped.client?.media_plan?.landing_url || null,
                daily_budget: payload.dailyBudgetOverride || payload.dailyBudget || scoped.client?.media_plan?.daily_budget || null,
                page_id: payload.pageId || scoped.client?.media_plan?.page_id || null,
                instagram_actor_id: payload.instagramActorId || scoped.client?.media_plan?.instagram_actor_id || null
            },
            meta_launch: {
                result: {
                    ...result,
                    launched_at: new Date().toISOString()
                }
            }
        });
        return res.status(201).json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/launch/preview', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const options = req.body || {};
        const result = previewMetaLaunchPayload(req.params.clientId, options);
        await updateClient(req.params.clientId, {
            media_plan: {
                channel: 'meta',
                ...(Array.isArray(result?.meta?.selectedCreativeIds) ? { selected_creative_ids: result.meta.selectedCreativeIds } : {}),
                landing_url: result?.meta?.landingUrl || null,
                daily_budget: options.dailyBudgetOverride || options.dailyBudget || scoped.client?.media_plan?.daily_budget || null,
                page_id: options.pageId || scoped.client?.media_plan?.page_id || null,
                instagram_actor_id: options.instagramActorId || scoped.client?.media_plan?.instagram_actor_id || null
            },
            meta_launch: {
                preview: {
                    ...result,
                    generated_at: new Date().toISOString()
                }
            }
        });
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/insights', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await listMetaInsightsForClient(req.params.clientId, {
            adAccountId: req.query?.adAccountId,
            entityId: req.query?.entityId,
            campaignId: req.query?.campaignId,
            adsetId: req.query?.adsetId,
            adId: req.query?.adId,
            fields: req.query?.fields,
            level: req.query?.level,
            datePreset: req.query?.datePreset,
            since: req.query?.since,
            until: req.query?.until,
            timeIncrement: req.query?.timeIncrement,
            limit: parseInteger(req.query?.limit, 100, { min: 1, max: 500 }),
            breakdowns: parseCsv(req.query?.breakdowns),
            actionBreakdowns: parseCsv(req.query?.actionBreakdowns),
            fetchAll: parseBoolean(req.query?.fetchAll, false),
            maxPages: parseInteger(req.query?.maxPages, 20, { min: 1, max: 100 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/insights/sync', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const source = req.body && Object.keys(req.body).length > 0 ? req.body : req.query;
        const result = await syncMetaInsightsForClient(req.params.clientId, {
            adAccountId: source?.adAccountId,
            entityId: source?.entityId,
            campaignId: source?.campaignId,
            adsetId: source?.adsetId,
            adId: source?.adId,
            fields: source?.fields,
            level: source?.level,
            datePreset: source?.datePreset,
            since: source?.since,
            until: source?.until,
            timeIncrement: source?.timeIncrement,
            limit: parseInteger(source?.limit, 500, { min: 1, max: 500 }),
            breakdowns: Array.isArray(source?.breakdowns) ? source.breakdowns : parseCsv(source?.breakdowns),
            actionBreakdowns: Array.isArray(source?.actionBreakdowns) ? source.actionBreakdowns : parseCsv(source?.actionBreakdowns),
            fetchAll: parseBoolean(source?.fetchAll, true),
            maxPages: parseInteger(source?.maxPages, 30, { min: 1, max: 200 })
        });
        await updateClient(req.params.clientId, {
            meta_analytics: {
                last_sync_at: result?.sync_run?.completed_at || new Date().toISOString()
            }
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/insights/sync-status', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await getMetaInsightsSyncStatusForClient(req.params.clientId, {
            limitRuns: parseInteger(req.query?.limitRuns, 20, { min: 1, max: 200 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/insights/normalized', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await listNormalizedMetaMetricsForClient(req.params.clientId, {
            groupBy: req.query?.groupBy,
            level: req.query?.level,
            adAccountId: req.query?.adAccountId,
            campaignId: req.query?.campaignId,
            adsetId: req.query?.adsetId,
            adId: req.query?.adId,
            since: req.query?.since,
            until: req.query?.until,
            limit: parseInteger(req.query?.limit, 500, { min: 1, max: 2000 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/analyst/report', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await buildMetaAnalystReportForClient(req.params.clientId, {
            adAccountId: req.query?.adAccountId,
            campaignId: req.query?.campaignId,
            level: req.query?.level,
            since: req.query?.since,
            until: req.query?.until,
            lookbackDays: parseInteger(req.query?.lookbackDays, 7, { min: 3, max: 30 }),
            minSpend: parseFloatValue(req.query?.minSpend, 20),
            minImpressions: parseInteger(req.query?.minImpressions, 1000, { min: 0, max: 100000000 }),
            limitCampaigns: parseInteger(req.query?.limitCampaigns, 25, { min: 5, max: 200 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/analyst/summary', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await buildMetaAnalystSummaryForClient(req.params.clientId, {
            adAccountId: req.query?.adAccountId,
            campaignId: req.query?.campaignId,
            level: req.query?.level,
            since: req.query?.since,
            until: req.query?.until,
            lookbackDays: parseInteger(req.query?.lookbackDays, 7, { min: 3, max: 30 }),
            minSpend: parseFloatValue(req.query?.minSpend, 20),
            minImpressions: parseInteger(req.query?.minImpressions, 1000, { min: 0, max: 100000000 }),
            limitCampaigns: parseInteger(req.query?.limitCampaigns, 25, { min: 5, max: 200 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/memory', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await addMetaMemoryEntryForClient(req.params.clientId, {
            type: req.body?.type,
            source: req.body?.source,
            campaignId: req.body?.campaignId,
            text: req.body?.text,
            metadata: req.body?.metadata
        });
        return res.status(201).json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.post('/clients/:clientId/rag', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await addMetaKnowledgeDocumentsForClient(req.params.clientId, {
            documents: req.body?.documents,
            source: req.body?.source
        });
        return res.status(201).json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/memory', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await listMetaMemoryForClient(req.params.clientId, {
            type: req.query?.type,
            limit: parseInteger(req.query?.limit, 50, { min: 1, max: 500 })
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

router.get('/clients/:clientId/memory/search', async (req, res) => {
    const scoped = ensureClientAccess(req, res);
    if (!scoped) return;

    try {
        const result = await searchMetaMemoryForClient(req.params.clientId, {
            query: req.query?.q,
            topK: parseInteger(req.query?.topK, 5, { min: 1, max: 30 }),
            minScore: parseFloatValue(req.query?.minScore, 0.45),
            types: parseCsv(req.query?.types)
        });
        return res.json(result);
    } catch (error) {
        return sendServiceError(res, error);
    }
});

export default router;
