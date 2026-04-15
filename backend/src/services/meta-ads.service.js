import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import OpenAI from 'openai';
import { loadClient, saveClient } from './storage.service.js';
import { extractResponseText } from '../utils/llm-compat.js';

const META_GRAPH_BASE_URL = String(process.env.META_GRAPH_BASE_URL || 'https://graph.facebook.com')
    .trim()
    .replace(/\/+$/g, '');
const META_GRAPH_API_VERSION = String(process.env.META_GRAPH_API_VERSION || 'v24.0')
    .trim()
    .replace(/^\/+/g, '');
const META_EMBEDDING_MODEL = String(process.env.META_EMBEDDING_MODEL || 'text-embedding-3-small').trim();
const META_MAX_MEMORY_ITEMS = Math.max(100, Number.parseInt(process.env.META_MAX_MEMORY_ITEMS || '3000', 10) || 3000);
const META_MEMORY_DIR = path.join(process.cwd(), 'data', 'meta-memory');
const META_INSIGHTS_DIR = path.join(process.cwd(), 'data', 'meta-insights');
const META_MAX_INSIGHT_ROWS = Math.max(
    1000,
    Number.parseInt(process.env.META_MAX_INSIGHT_ROWS || '150000', 10) || 150000
);
const META_MAX_SYNC_RUNS = Math.max(20, Number.parseInt(process.env.META_MAX_SYNC_RUNS || '300', 10) || 300);
const META_DEFAULT_ADSET_BID_AMOUNT = Math.max(
    1,
    Number.parseInt(process.env.META_DEFAULT_ADSET_BID_AMOUNT || '200', 10) || 200
);
const META_OAUTH_DIALOG_BASE_URL = String(process.env.META_OAUTH_DIALOG_BASE_URL || 'https://www.facebook.com')
    .trim()
    .replace(/\/+$/g, '');
const META_APP_ID = String(process.env.META_APP_ID || '').trim();
const META_APP_SECRET = String(process.env.META_APP_SECRET || '').trim();
const META_OAUTH_REDIRECT_URI = String(process.env.META_OAUTH_REDIRECT_URI || '').trim();
const META_OAUTH_SCOPES = String(
    process.env.META_OAUTH_SCOPES ||
    'ads_management,ads_read,business_management'
)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || '').trim();
const OPENAI_BASE_URL = String(process.env.OPENAI_BASE_URL || '').trim();
const META_ANALYST_SUMMARY_MODEL = String(process.env.OPENAI_META_ANALYST_MODEL || 'gpt-5.4-mini').trim();

let _openaiClient = null;

function buildServiceError(message, status = 400, details = null) {
    const error = new Error(message);
    error.status = status;
    if (details) error.details = details;
    return error;
}

function nowIso() {
    return new Date().toISOString();
}

function makeId(prefix = 'meta') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function clampInt(value, min, max, fallback) {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(max, Math.max(min, parsed));
}

function normalizeAdAccountId(rawValue) {
    const value = String(rawValue || '').trim();
    if (!value) return null;
    return value.replace(/^act_/i, '');
}

function asActId(rawValue) {
    const accountId = normalizeAdAccountId(rawValue);
    return accountId ? `act_${accountId}` : null;
}

function normalizeText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

function sanitizePathSegment(rawValue, fallback = 'client') {
    const normalized = String(rawValue || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const safe = normalized
        .replace(/[\\/]+/g, '-')
        .replace(/[^A-Za-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);

    return safe || fallback;
}

function normalizeCollectionValue(value) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (Array.isArray(value) || typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

function parseFiniteNumber(rawValue, fallback = 0) {
    const parsed = Number.parseFloat(String(rawValue ?? '').replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : fallback;
}

function parseFiniteInt(rawValue, fallback = 0) {
    const parsed = Number.parseInt(String(rawValue ?? ''), 10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function round(value, precision = 4) {
    const factor = 10 ** precision;
    return Math.round((Number(value) || 0) * factor) / factor;
}

function safeDivide(numerator, denominator) {
    const n = Number(numerator) || 0;
    const d = Number(denominator) || 0;
    if (d <= 0) return 0;
    return n / d;
}

function percentChange(current, previous) {
    const c = Number(current) || 0;
    const p = Number(previous) || 0;
    if (p <= 0) return null;
    return ((c - p) / p) * 100;
}

function shiftDateIso(dateIso, deltaDays = 0) {
    const date = new Date(`${String(dateIso)}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return null;
    date.setUTCDate(date.getUTCDate() + Number(deltaDays || 0));
    return date.toISOString().slice(0, 10);
}

function isDateInRange(dateIso, since, until) {
    const dateValue = String(dateIso || '').slice(0, 10);
    if (!dateValue) return false;
    if (since && dateValue < since) return false;
    if (until && dateValue > until) return false;
    return true;
}

function median(numbers = []) {
    const clean = (numbers || [])
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value))
        .sort((a, b) => a - b);

    if (clean.length === 0) return null;
    const middle = Math.floor(clean.length / 2);
    if (clean.length % 2 === 0) {
        return (clean[middle - 1] + clean[middle]) / 2;
    }
    return clean[middle];
}

function cosineSimilarity(vectorA, vectorB) {
    if (!Array.isArray(vectorA) || !Array.isArray(vectorB) || vectorA.length === 0 || vectorA.length !== vectorB.length) {
        return 0;
    }

    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < vectorA.length; i += 1) {
        const a = Number(vectorA[i]) || 0;
        const b = Number(vectorB[i]) || 0;
        dot += a * b;
        magA += a * a;
        magB += b * b;
    }

    if (magA === 0 || magB === 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function lexicalScore(query, text) {
    const queryTokens = normalizeText(query).toLowerCase().split(' ').filter((token) => token.length > 2);
    if (queryTokens.length === 0) return 0;

    const textSet = new Set(
        normalizeText(text)
            .toLowerCase()
            .split(' ')
            .map((token) => token.replace(/[^a-z0-9_-]/g, ''))
            .filter((token) => token.length > 2)
    );

    let matches = 0;
    for (const token of queryTokens) {
        if (textSet.has(token)) matches += 1;
    }

    return matches / queryTokens.length;
}

function stripEmbedding(item) {
    const clone = { ...(item || {}) };
    delete clone.embedding;
    return clone;
}

function getOpenAIClient() {
    if (_openaiClient) return _openaiClient;
    if (!OPENAI_API_KEY) {
        throw buildServiceError('OPENAI_API_KEY não configurada para embeddings da memória Meta', 400);
    }

    _openaiClient = OPENAI_BASE_URL
        ? new OpenAI({ apiKey: OPENAI_API_KEY, baseURL: OPENAI_BASE_URL })
        : new OpenAI({ apiKey: OPENAI_API_KEY });
    return _openaiClient;
}

function getMetaTokenKey() {
    const keyRaw = String(process.env.META_TOKEN_ENCRYPTION_KEY || '').trim();
    if (!keyRaw) {
        throw buildServiceError('META_TOKEN_ENCRYPTION_KEY não configurada para armazenar token da Meta com segurança', 400);
    }
    return crypto.createHash('sha256').update(keyRaw).digest();
}

function encryptSecret(plainText) {
    const key = getMetaTokenKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(String(plainText || ''), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decryptSecret(cipherText) {
    try {
        const key = getMetaTokenKey();
        const [ivEncoded, tagEncoded, dataEncoded] = String(cipherText || '').split('.');
        if (!ivEncoded || !tagEncoded || !dataEncoded) {
            throw new Error('Formato inválido');
        }

        const iv = Buffer.from(ivEncoded, 'base64url');
        const tag = Buffer.from(tagEncoded, 'base64url');
        const data = Buffer.from(dataEncoded, 'base64url');

        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
        return decrypted.toString('utf8');
    } catch {
        throw buildServiceError('Falha ao descriptografar o token da Meta. Verifique META_TOKEN_ENCRYPTION_KEY.', 500);
    }
}

function getClientOrThrow(clientId) {
    const loaded = loadClient(clientId);
    if (!loaded?.success || !loaded.client) {
        throw buildServiceError('Cliente não encontrado', 404);
    }
    return loaded.client;
}

function getMetaIntegrationRecord(clientRecord) {
    return clientRecord?.integrations?.meta_ads || null;
}

function sanitizeMetaConnection(record) {
    if (!record) return null;
    const safe = { ...record };
    delete safe.access_token_encrypted;
    return safe;
}

function persistClientRecord(clientRecord) {
    const saved = saveClient(clientRecord);
    if (!saved?.success) {
        throw buildServiceError('Falha ao persistir cliente', 500);
    }
    return saved;
}

function patchMetaIntegration(clientRecord, patch = {}) {
    const current = getMetaIntegrationRecord(clientRecord) || {};
    const timestamp = nowIso();

    const nextMeta = {
        ...current,
        ...patch,
        connected_at:
            current.connected_at ||
            patch.connected_at ||
            (patch.status === 'connected' ? timestamp : current.connected_at || null),
        updated_at: timestamp
    };

    const nextClient = {
        ...clientRecord,
        metadata: {
            ...(clientRecord.metadata || {}),
            updated_at: timestamp
        },
        integrations: {
            ...(clientRecord.integrations || {}),
            meta_ads: nextMeta
        }
    };

    persistClientRecord(nextClient);
    return nextMeta;
}

function getDefaultMetaScopes() {
    return [...META_OAUTH_SCOPES];
}

function assertOAuthConfigured() {
    if (!META_APP_ID || !META_APP_SECRET) {
        throw buildServiceError('META_APP_ID e META_APP_SECRET são obrigatórios para OAuth da Meta', 400);
    }
}

async function ensureInsightsDir() {
    await fs.mkdir(META_INSIGHTS_DIR, { recursive: true });
}

async function ensureMemoryDir() {
    await fs.mkdir(META_MEMORY_DIR, { recursive: true });
}

function getMemoryFilePath(clientId) {
    const safeClientId = sanitizePathSegment(clientId, 'client');
    return path.join(META_MEMORY_DIR, `${safeClientId}.json`);
}

async function loadMemoryStore(clientId) {
    await ensureMemoryDir();
    const filePath = getMemoryFilePath(clientId);
    try {
        const raw = await fs.readFile(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
            client_id: clientId,
            updated_at: parsed.updated_at || null,
            items: Array.isArray(parsed.items) ? parsed.items : []
        };
    } catch {
        return {
            client_id: clientId,
            updated_at: null,
            items: []
        };
    }
}

async function saveMemoryStore(clientId, store) {
    await ensureMemoryDir();
    const filePath = getMemoryFilePath(clientId);
    const payload = {
        client_id: clientId,
        updated_at: nowIso(),
        items: (store?.items || []).slice(-META_MAX_MEMORY_ITEMS)
    };
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
    return payload;
}

function getInsightsFilePath(clientId) {
    const safeClientId = sanitizePathSegment(clientId, 'client');
    return path.join(META_INSIGHTS_DIR, `${safeClientId}.json`);
}

async function loadInsightsStore(clientId) {
    await ensureInsightsDir();
    const filePath = getInsightsFilePath(clientId);
    try {
        const raw = await fs.readFile(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        return {
            client_id: clientId,
            updated_at: parsed.updated_at || null,
            rows: Array.isArray(parsed.rows) ? parsed.rows : [],
            sync_runs: Array.isArray(parsed.sync_runs) ? parsed.sync_runs : []
        };
    } catch {
        return {
            client_id: clientId,
            updated_at: null,
            rows: [],
            sync_runs: []
        };
    }
}

async function saveInsightsStore(clientId, store) {
    await ensureInsightsDir();
    const filePath = getInsightsFilePath(clientId);
    const payload = {
        client_id: clientId,
        updated_at: nowIso(),
        rows: (store?.rows || []).slice(-META_MAX_INSIGHT_ROWS),
        sync_runs: (store?.sync_runs || []).slice(-META_MAX_SYNC_RUNS)
    };
    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
    return payload;
}

async function createEmbeddings(texts) {
    const normalized = (Array.isArray(texts) ? texts : [texts])
        .map((item) => normalizeText(item))
        .filter(Boolean);

    if (normalized.length === 0) return [];

    const client = getOpenAIClient();
    const response = await client.embeddings.create({
        model: META_EMBEDDING_MODEL,
        input: normalized
    });

    return [...(response.data || [])]
        .sort((a, b) => a.index - b.index)
        .map((row) => row.embedding);
}

async function graphApiRequest({ graphPath, accessToken, method = 'GET', query = {}, body = {} }) {
    const cleanPath = String(graphPath || '').replace(/^\/+/g, '');
    if (!cleanPath) {
        throw buildServiceError('Path da Meta API inválido', 500);
    }

    if (!accessToken) {
        throw buildServiceError('Token da Meta ausente', 400);
    }

    const url = new URL(`${META_GRAPH_BASE_URL}/${META_GRAPH_API_VERSION}/${cleanPath}`);
    const normalizedQuery = { ...(query || {}), access_token: accessToken };
    for (const [key, rawValue] of Object.entries(normalizedQuery)) {
        const normalizedValue = normalizeCollectionValue(rawValue);
        if (normalizedValue !== null) {
            url.searchParams.set(key, normalizedValue);
        }
    }

    const requestMethod = String(method || 'GET').toUpperCase();
    const options = {
        method: requestMethod,
        headers: {}
    };

    if (requestMethod !== 'GET') {
        const formData = new URLSearchParams();
        formData.set('access_token', accessToken);
        for (const [key, rawValue] of Object.entries(body || {})) {
            const normalizedValue = normalizeCollectionValue(rawValue);
            if (normalizedValue !== null) {
                formData.set(key, normalizedValue);
            }
        }
        options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
        options.body = formData.toString();
    }

    const response = await fetch(url, options);
    const rawText = await response.text();

    let payload = {};
    try {
        payload = rawText ? JSON.parse(rawText) : {};
    } catch {
        payload = { raw: rawText };
    }

    if (!response.ok || payload?.error) {
        const apiError = payload?.error || {};
        const message = apiError.message || `Meta API retornou HTTP ${response.status}`;
        throw buildServiceError(message, response.status, {
            type: apiError.type || null,
            code: apiError.code || null,
            subcode: apiError.error_subcode || null,
            fbtrace_id: apiError.fbtrace_id || null,
            error_user_title: apiError.error_user_title || null,
            error_user_msg: apiError.error_user_msg || null,
            error_data: apiError.error_data || null
        });
    }

    return payload;
}

async function graphApiAbsoluteRequest({ absoluteUrl, method = 'GET' }) {
    const url = String(absoluteUrl || '').trim();
    if (!url) {
        throw buildServiceError('URL absoluta da Meta API inválida', 500);
    }

    const response = await fetch(url, { method: String(method || 'GET').toUpperCase() });
    const rawText = await response.text();

    let payload = {};
    try {
        payload = rawText ? JSON.parse(rawText) : {};
    } catch {
        payload = { raw: rawText };
    }

    if (!response.ok || payload?.error) {
        const apiError = payload?.error || {};
        const message = apiError.message || `Meta API retornou HTTP ${response.status}`;
        throw buildServiceError(message, response.status, {
            type: apiError.type || null,
            code: apiError.code || null,
            subcode: apiError.error_subcode || null,
            fbtrace_id: apiError.fbtrace_id || null,
            error_user_title: apiError.error_user_title || null,
            error_user_msg: apiError.error_user_msg || null,
            error_data: apiError.error_data || null
        });
    }

    return payload;
}

function extractActionValue(actions = [], actionTypes = []) {
    if (!Array.isArray(actions) || actions.length === 0) return 0;
    const lookup = new Set((actionTypes || []).map((item) => String(item || '').toLowerCase()).filter(Boolean));
    if (lookup.size === 0) return 0;

    let total = 0;
    for (const action of actions) {
        const type = String(action?.action_type || '').toLowerCase();
        if (!lookup.has(type)) continue;
        total += parseFiniteNumber(action?.value, 0);
    }
    return total;
}

function computeInsightsKey({
    adAccountId,
    level,
    campaignId,
    adsetId,
    adId,
    dateStart,
    dateStop,
    breakdownsKey
}) {
    const base = [
        String(adAccountId || ''),
        String(level || ''),
        String(campaignId || ''),
        String(adsetId || ''),
        String(adId || ''),
        String(dateStart || ''),
        String(dateStop || ''),
        String(breakdownsKey || '')
    ].join('|');

    return crypto.createHash('sha1').update(base).digest('hex');
}

function normalizeInsightRow(rawRow = {}, { adAccountId, level = 'campaign', syncRunId = null, fetchedAt = nowIso() } = {}) {
    const impressions = parseFiniteInt(rawRow.impressions, 0);
    const reach = parseFiniteInt(rawRow.reach, 0);
    const clicks = parseFiniteInt(rawRow.clicks, 0);
    const spend = parseFiniteNumber(rawRow.spend, 0);
    const ctr = parseFiniteNumber(rawRow.ctr, impressions > 0 ? (clicks / impressions) * 100 : 0);
    const cpc = parseFiniteNumber(rawRow.cpc, clicks > 0 ? spend / clicks : 0);
    const cpm = parseFiniteNumber(rawRow.cpm, impressions > 0 ? (spend * 1000) / impressions : 0);

    const actions = Array.isArray(rawRow.actions) ? rawRow.actions : [];
    const costPerActionType = Array.isArray(rawRow.cost_per_action_type) ? rawRow.cost_per_action_type : [];

    const leads = extractActionValue(actions, ['lead', 'onsite_conversion.lead_grouped']);
    const purchases = extractActionValue(actions, ['purchase', 'offsite_conversion.fb_pixel_purchase']);
    const addToCart = extractActionValue(actions, ['add_to_cart', 'offsite_conversion.fb_pixel_add_to_cart']);
    const initiateCheckout = extractActionValue(actions, ['initiate_checkout', 'offsite_conversion.fb_pixel_initiate_checkout']);
    const landingPageView = extractActionValue(actions, ['landing_page_view']);
    const linkClicks = extractActionValue(actions, ['link_click']);
    const messagingConversations = extractActionValue(actions, ['onsite_conversion.messaging_conversation_started_7d']);

    const breakdownsKey = JSON.stringify({
        country: rawRow.country || null,
        region: rawRow.region || null,
        age: rawRow.age || null,
        gender: rawRow.gender || null,
        platform_position: rawRow.platform_position || null,
        publisher_platform: rawRow.publisher_platform || null,
        device_platform: rawRow.device_platform || null
    });

    const rowKey = computeInsightsKey({
        adAccountId,
        level,
        campaignId: rawRow.campaign_id || null,
        adsetId: rawRow.adset_id || null,
        adId: rawRow.ad_id || null,
        dateStart: rawRow.date_start || null,
        dateStop: rawRow.date_stop || null,
        breakdownsKey
    });

    return {
        row_key: rowKey,
        sync_run_id: syncRunId,
        fetched_at: fetchedAt,
        level: String(level || 'campaign'),
        ad_account_id: normalizeAdAccountId(adAccountId),
        campaign_id: rawRow.campaign_id ? String(rawRow.campaign_id) : null,
        campaign_name: rawRow.campaign_name ? String(rawRow.campaign_name) : null,
        adset_id: rawRow.adset_id ? String(rawRow.adset_id) : null,
        adset_name: rawRow.adset_name ? String(rawRow.adset_name) : null,
        ad_id: rawRow.ad_id ? String(rawRow.ad_id) : null,
        ad_name: rawRow.ad_name ? String(rawRow.ad_name) : null,
        date_start: rawRow.date_start ? String(rawRow.date_start) : null,
        date_stop: rawRow.date_stop ? String(rawRow.date_stop) : null,
        metrics: {
            impressions,
            reach,
            clicks,
            spend: round(spend, 6),
            ctr: round(ctr, 6),
            cpc: round(cpc, 6),
            cpm: round(cpm, 6),
            leads: round(leads, 6),
            purchases: round(purchases, 6),
            add_to_cart: round(addToCart, 6),
            initiate_checkout: round(initiateCheckout, 6),
            landing_page_view: round(landingPageView, 6),
            link_click: round(linkClicks, 6),
            messaging_conversations: round(messagingConversations, 6)
        },
        actions,
        cost_per_action_type: costPerActionType,
        raw_breakdowns: {
            country: rawRow.country || null,
            region: rawRow.region || null,
            age: rawRow.age || null,
            gender: rawRow.gender || null,
            platform_position: rawRow.platform_position || null,
            publisher_platform: rawRow.publisher_platform || null,
            device_platform: rawRow.device_platform || null
        }
    };
}

function makeMetricsAccumulator() {
    return {
        impressions: 0,
        reach: 0,
        clicks: 0,
        spend: 0,
        ctr: 0,
        cpc: 0,
        cpm: 0,
        leads: 0,
        purchases: 0,
        add_to_cart: 0,
        initiate_checkout: 0,
        landing_page_view: 0,
        link_click: 0,
        messaging_conversations: 0
    };
}

function mergeMetrics(accumulator, metrics = {}) {
    const next = accumulator || makeMetricsAccumulator();
    next.impressions += parseFiniteInt(metrics.impressions, 0);
    next.reach += parseFiniteInt(metrics.reach, 0);
    next.clicks += parseFiniteInt(metrics.clicks, 0);
    next.spend += parseFiniteNumber(metrics.spend, 0);
    next.leads += parseFiniteNumber(metrics.leads, 0);
    next.purchases += parseFiniteNumber(metrics.purchases, 0);
    next.add_to_cart += parseFiniteNumber(metrics.add_to_cart, 0);
    next.initiate_checkout += parseFiniteNumber(metrics.initiate_checkout, 0);
    next.landing_page_view += parseFiniteNumber(metrics.landing_page_view, 0);
    next.link_click += parseFiniteNumber(metrics.link_click, 0);
    next.messaging_conversations += parseFiniteNumber(metrics.messaging_conversations, 0);

    next.ctr = next.impressions > 0 ? (next.clicks / next.impressions) * 100 : 0;
    next.cpc = next.clicks > 0 ? next.spend / next.clicks : 0;
    next.cpm = next.impressions > 0 ? (next.spend * 1000) / next.impressions : 0;
    return next;
}

function sanitizeMetrics(metrics = {}) {
    return {
        impressions: parseFiniteInt(metrics.impressions, 0),
        reach: parseFiniteInt(metrics.reach, 0),
        clicks: parseFiniteInt(metrics.clicks, 0),
        spend: round(metrics.spend, 6),
        ctr: round(metrics.ctr, 6),
        cpc: round(metrics.cpc, 6),
        cpm: round(metrics.cpm, 6),
        leads: round(metrics.leads, 6),
        purchases: round(metrics.purchases, 6),
        add_to_cart: round(metrics.add_to_cart, 6),
        initiate_checkout: round(metrics.initiate_checkout, 6),
        landing_page_view: round(metrics.landing_page_view, 6),
        link_click: round(metrics.link_click, 6),
        messaging_conversations: round(metrics.messaging_conversations, 6)
    };
}

function getConnectedMetaToken(clientRecord) {
    const connection = getMetaIntegrationRecord(clientRecord);
    if (!connection || connection.status !== 'connected' || !connection.access_token_encrypted) {
        throw buildServiceError('Integração Meta não conectada para este cliente', 400);
    }
    const accessToken = decryptSecret(connection.access_token_encrypted);
    return {
        connection,
        accessToken
    };
}

export function getMetaModuleHealth() {
    return {
        success: true,
        graph_api: {
            base_url: META_GRAPH_BASE_URL,
            version: META_GRAPH_API_VERSION
        },
        token_encryption_configured: Boolean(String(process.env.META_TOKEN_ENCRYPTION_KEY || '').trim()),
        oauth: {
            app_id_configured: Boolean(META_APP_ID),
            app_secret_configured: Boolean(META_APP_SECRET),
            redirect_uri: META_OAUTH_REDIRECT_URI || null,
            scopes: getDefaultMetaScopes()
        },
        embeddings: {
            enabled: Boolean(OPENAI_API_KEY),
            model: META_EMBEDDING_MODEL
        },
        memory_dir: META_MEMORY_DIR,
        insights_dir: META_INSIGHTS_DIR
    };
}

export function getMetaConnectionForClient(clientId) {
    const clientRecord = getClientOrThrow(clientId);
    return {
        success: true,
        connection: sanitizeMetaConnection(getMetaIntegrationRecord(clientRecord))
    };
}

export function buildMetaOAuthUrlForClient(clientId, { redirectUri = null, state = null, scopes = null } = {}) {
    getClientOrThrow(clientId);
    assertOAuthConfigured();

    const normalizedRedirectUri = String(redirectUri || META_OAUTH_REDIRECT_URI || '').trim();
    if (!normalizedRedirectUri) {
        throw buildServiceError('redirectUri é obrigatório para iniciar OAuth da Meta', 400);
    }

    const resolvedScopes = Array.isArray(scopes) && scopes.length > 0
        ? scopes.map((item) => String(item || '').trim()).filter(Boolean)
        : getDefaultMetaScopes();
    const normalizedState = String(state || `${clientId}:${makeId('oauth')}`).trim();

    const url = new URL(`${META_OAUTH_DIALOG_BASE_URL}/${META_GRAPH_API_VERSION}/dialog/oauth`);
    url.searchParams.set('client_id', META_APP_ID);
    url.searchParams.set('redirect_uri', normalizedRedirectUri);
    url.searchParams.set('state', normalizedState);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', resolvedScopes.join(','));

    return {
        success: true,
        client_id: clientId,
        oauth_url: url.toString(),
        state: normalizedState,
        redirect_uri: normalizedRedirectUri,
        scopes: resolvedScopes
    };
}

async function exchangeMetaOAuthCode({ code, redirectUri }) {
    assertOAuthConfigured();

    const normalizedCode = String(code || '').trim();
    if (!normalizedCode) {
        throw buildServiceError('code é obrigatório para exchange OAuth da Meta', 400);
    }

    const normalizedRedirectUri = String(redirectUri || META_OAUTH_REDIRECT_URI || '').trim();
    if (!normalizedRedirectUri) {
        throw buildServiceError('redirectUri é obrigatório para exchange OAuth da Meta', 400);
    }

    const shortTokenUrl = new URL(`${META_GRAPH_BASE_URL}/${META_GRAPH_API_VERSION}/oauth/access_token`);
    shortTokenUrl.searchParams.set('client_id', META_APP_ID);
    shortTokenUrl.searchParams.set('client_secret', META_APP_SECRET);
    shortTokenUrl.searchParams.set('redirect_uri', normalizedRedirectUri);
    shortTokenUrl.searchParams.set('code', normalizedCode);

    const shortLived = await graphApiAbsoluteRequest({
        absoluteUrl: shortTokenUrl.toString(),
        method: 'GET'
    });

    const shortToken = String(shortLived?.access_token || '').trim();
    if (!shortToken) {
        throw buildServiceError('Meta OAuth não retornou access_token', 502);
    }

    try {
        const longTokenUrl = new URL(`${META_GRAPH_BASE_URL}/${META_GRAPH_API_VERSION}/oauth/access_token`);
        longTokenUrl.searchParams.set('grant_type', 'fb_exchange_token');
        longTokenUrl.searchParams.set('client_id', META_APP_ID);
        longTokenUrl.searchParams.set('client_secret', META_APP_SECRET);
        longTokenUrl.searchParams.set('fb_exchange_token', shortToken);

        const longLived = await graphApiAbsoluteRequest({
            absoluteUrl: longTokenUrl.toString(),
            method: 'GET'
        });

        if (longLived?.access_token) {
            return {
                access_token: String(longLived.access_token),
                token_type: longLived.token_type || shortLived.token_type || null,
                expires_in: parseFiniteInt(longLived.expires_in, 0),
                is_long_lived: true
            };
        }
    } catch {
        // fallback para short-lived quando exchange de longo prazo não estiver disponível
    }

    return {
        access_token: shortToken,
        token_type: shortLived.token_type || null,
        expires_in: parseFiniteInt(shortLived.expires_in, 0),
        is_long_lived: false
    };
}

export async function exchangeMetaOAuthCodeForClient(clientId, payload = {}) {
    getClientOrThrow(clientId);

    const exchanged = await exchangeMetaOAuthCode({
        code: payload.code,
        redirectUri: payload.redirectUri
    });

    const connected = await connectMetaForClient({
        clientId,
        accessToken: exchanged.access_token,
        adAccountId: payload.adAccountId,
        businessId: payload.businessId,
        pixelId: payload.pixelId,
        appId: payload.appId,
        systemUserId: payload.systemUserId
    });

    return {
        success: true,
        connection: connected.connection,
        me: connected.me,
        ad_account: connected.ad_account,
        token: {
            token_type: exchanged.token_type,
            expires_in: exchanged.expires_in,
            is_long_lived: exchanged.is_long_lived
        }
    };
}

export async function connectMetaForClient({
    clientId,
    accessToken,
    adAccountId = null,
    businessId = undefined,
    pixelId = undefined,
    appId = undefined,
    systemUserId = undefined
}) {
    const normalizedToken = String(accessToken || '').trim();
    if (!normalizedToken) {
        throw buildServiceError('accessToken é obrigatório para conectar a Meta', 400);
    }

    const clientRecord = getClientOrThrow(clientId);
    const current = getMetaIntegrationRecord(clientRecord) || {};
    const resolvedAdAccountId = normalizeAdAccountId(adAccountId || current.ad_account_id || null);

    const me = await graphApiRequest({
        graphPath: 'me',
        accessToken: normalizedToken,
        query: { fields: 'id,name' }
    });

    let adAccountSnapshot = null;
    if (resolvedAdAccountId) {
        adAccountSnapshot = await graphApiRequest({
            graphPath: asActId(resolvedAdAccountId),
            accessToken: normalizedToken,
            query: { fields: 'id,name,account_status,currency,timezone_name' }
        });
    }

    const patch = {
        status: 'connected',
        connected_at: current.connected_at || nowIso(),
        last_validated_at: nowIso(),
        token_last4: normalizedToken.slice(-4),
        access_token_encrypted: encryptSecret(normalizedToken),
        ad_account_id: resolvedAdAccountId,
        business_id: businessId !== undefined ? (businessId ? String(businessId) : null) : current.business_id || null,
        pixel_id: pixelId !== undefined ? (pixelId ? String(pixelId) : null) : current.pixel_id || null,
        app_id: appId !== undefined ? (appId ? String(appId) : null) : current.app_id || null,
        system_user_id: systemUserId !== undefined ? (systemUserId ? String(systemUserId) : null) : current.system_user_id || null,
        meta_user_id: me?.id || null,
        meta_user_name: me?.name || null
    };

    const savedConnection = patchMetaIntegration(clientRecord, patch);

    return {
        success: true,
        connection: sanitizeMetaConnection(savedConnection),
        me,
        ad_account: adAccountSnapshot
    };
}

export function disconnectMetaForClient(clientId) {
    const clientRecord = getClientOrThrow(clientId);
    const current = getMetaIntegrationRecord(clientRecord);

    if (!current) {
        return {
            success: true,
            connection: null
        };
    }

    const patch = {
        status: 'disconnected',
        disconnected_at: nowIso(),
        access_token_encrypted: null,
        token_last4: null
    };

    const savedConnection = patchMetaIntegration(clientRecord, patch);
    return {
        success: true,
        connection: sanitizeMetaConnection(savedConnection)
    };
}

export async function listMetaAdAccountsForClient(clientId, { limit = 25 } = {}) {
    const clientRecord = getClientOrThrow(clientId);
    const { accessToken } = getConnectedMetaToken(clientRecord);
    const safeLimit = clampInt(limit, 1, 200, 25);

    const response = await graphApiRequest({
        graphPath: 'me/adaccounts',
        accessToken,
        query: {
            fields: 'id,name,account_status,currency,timezone_name,timezone_offset_hours_utc',
            limit: safeLimit
        }
    });

    return {
        success: true,
        data: response?.data || [],
        paging: response?.paging || null
    };
}

export async function listMetaCampaignsForClient(clientId, options = {}) {
    const clientRecord = getClientOrThrow(clientId);
    const { accessToken, connection } = getConnectedMetaToken(clientRecord);

    const accountId = normalizeAdAccountId(options.adAccountId || connection.ad_account_id);
    if (!accountId) {
        throw buildServiceError('adAccountId não definido. Conecte a conta da Meta com um ad account padrão.', 400);
    }

    const safeLimit = clampInt(options.limit, 1, 200, 50);
    const fields = normalizeText(
        options.fields ||
        'id,name,status,objective,effective_status,created_time,start_time,stop_time,daily_budget,lifetime_budget'
    );

    const query = {
        fields,
        limit: safeLimit
    };

    if (Array.isArray(options.effectiveStatus) && options.effectiveStatus.length > 0) {
        query.effective_status = options.effectiveStatus;
    }

    const response = await graphApiRequest({
        graphPath: `${asActId(accountId)}/campaigns`,
        accessToken,
        query
    });

    return {
        success: true,
        ad_account_id: accountId,
        data: response?.data || [],
        paging: response?.paging || null
    };
}

function parseBooleanLike(value, fallback = false) {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).trim().toLowerCase();
    if (['1', 'true', 'yes', 'y', 'on'].includes(normalized)) return true;
    if (['0', 'false', 'no', 'n', 'off'].includes(normalized)) return false;
    return fallback;
}

function toUpperOrDefault(value, fallback) {
    const normalized = normalizeText(value || fallback);
    return normalized ? normalized.toUpperCase() : '';
}

async function loadMetaEntityById({ id, accessToken, fields, fallback }) {
    if (!id) return fallback || { id: null };
    try {
        return await graphApiRequest({
            graphPath: String(id),
            accessToken,
            query: { fields }
        });
    } catch {
        return fallback || { id };
    }
}

async function createCampaignEntity({ clientId, accessToken, accountId, payload = {} }) {
    const name = normalizeText(payload.name);
    const objective = normalizeText(payload.objective);
    const status = toUpperOrDefault(payload.status, 'PAUSED');
    const isAdsetBudgetSharingEnabled = parseBooleanLike(payload.isAdsetBudgetSharingEnabled, false);

    if (!name) throw buildServiceError('name é obrigatório para criar campanha', 400);
    if (!objective) throw buildServiceError('objective é obrigatório para criar campanha', 400);

    const body = {
        name,
        objective,
        status,
        special_ad_categories: Array.isArray(payload.specialAdCategories) ? payload.specialAdCategories : [],
        is_adset_budget_sharing_enabled: isAdsetBudgetSharingEnabled
    };

    if (payload.buyingType) body.buying_type = String(payload.buyingType);
    if (payload.dailyBudget !== undefined) body.daily_budget = String(payload.dailyBudget);
    if (payload.lifetimeBudget !== undefined) body.lifetime_budget = String(payload.lifetimeBudget);
    if (payload.bidStrategy !== undefined) body.bid_strategy = String(payload.bidStrategy);
    if (payload.promotedObject !== undefined) body.promoted_object = payload.promotedObject;

    const created = await graphApiRequest({
        graphPath: `${asActId(accountId)}/campaigns`,
        accessToken,
        method: 'POST',
        body
    });

    const campaign = await loadMetaEntityById({
        id: created?.id || null,
        accessToken,
        fields: 'id,name,status,objective,effective_status,created_time,start_time,stop_time,daily_budget,lifetime_budget',
        fallback: { id: created?.id || null }
    });

    if (created?.id) {
        try {
            await addMetaMemoryEntryForClient(clientId, {
                type: 'campaign_launch',
                source: 'meta_api',
                campaignId: created.id,
                text: `Campanha criada na Meta. Nome: "${name}". Objective: "${objective}". Status inicial: "${status}". Conta: "${accountId}".`,
                metadata: {
                    ad_account_id: accountId,
                    objective,
                    status
                }
            });
        } catch {
            // memória é opcional; não deve bloquear criação da campanha
        }
    }

    return {
        accountId,
        campaign,
        objective,
        status,
        name
    };
}

export async function createMetaCampaignForClient(clientId, payload = {}) {
    const clientRecord = getClientOrThrow(clientId);
    const { accessToken, connection } = getConnectedMetaToken(clientRecord);

    const accountId = normalizeAdAccountId(payload.adAccountId || connection.ad_account_id);
    if (!accountId) {
        throw buildServiceError('adAccountId não definido. Informe no body ou configure no connect.', 400);
    }

    const result = await createCampaignEntity({
        clientId,
        accessToken,
        accountId,
        payload
    });

    return {
        success: true,
        ad_account_id: result.accountId,
        campaign: result.campaign
    };
}

export async function launchMetaCampaignForClient(clientId, payload = {}) {
    const clientRecord = getClientOrThrow(clientId);
    const { accessToken, connection } = getConnectedMetaToken(clientRecord);

    const accountId = normalizeAdAccountId(
        payload.adAccountId ||
        payload?.campaign?.adAccountId ||
        payload?.adset?.adAccountId ||
        connection.ad_account_id
    );
    if (!accountId) {
        throw buildServiceError('adAccountId não definido. Informe no body ou configure no connect.', 400);
    }

    const campaignPayload = (payload?.campaign && typeof payload.campaign === 'object')
        ? payload.campaign
        : payload;
    const adsetPayload = (payload?.adset && typeof payload.adset === 'object') ? payload.adset : null;
    const adPayload = (payload?.ad && typeof payload.ad === 'object') ? payload.ad : null;
    const adsPayload = Array.isArray(payload?.ads)
        ? payload.ads.filter((item) => item && typeof item === 'object')
        : [];

    const launch = {
        campaign: null,
        adset: null,
        ads: [],
        ad: null
    };

    try {
        const campaignResult = await createCampaignEntity({
            clientId,
            accessToken,
            accountId,
            payload: campaignPayload
        });
        launch.campaign = campaignResult.campaign;

        if (adsetPayload) {
            if (!launch.campaign?.id) {
                throw buildServiceError('Falha ao obter campaign id para criar adset', 500);
            }

            const adsetStatus = toUpperOrDefault(adsetPayload.status, campaignResult.status || 'PAUSED');
            const adsetName = normalizeText(adsetPayload.name || `${campaignResult.name || 'Campanha'} - Adset 01`);
            const targeting = adsetPayload.targeting;

            if (!adsetName) throw buildServiceError('adset.name é obrigatório para lançamento', 400);
            if (!targeting || typeof targeting !== 'object' || Array.isArray(targeting)) {
                throw buildServiceError('adset.targeting é obrigatório e deve ser objeto', 400);
            }
            if (adsetPayload.dailyBudget === undefined && adsetPayload.lifetimeBudget === undefined) {
                throw buildServiceError('adset.dailyBudget ou adset.lifetimeBudget é obrigatório para criar adset', 400);
            }

            const adsetBody = {
                name: adsetName,
                campaign_id: String(launch.campaign.id),
                status: adsetStatus,
                billing_event: toUpperOrDefault(adsetPayload.billingEvent, 'IMPRESSIONS'),
                optimization_goal: toUpperOrDefault(adsetPayload.optimizationGoal, 'LINK_CLICKS'),
                targeting
            };

            if (adsetPayload.dailyBudget !== undefined) adsetBody.daily_budget = String(adsetPayload.dailyBudget);
            if (adsetPayload.lifetimeBudget !== undefined) adsetBody.lifetime_budget = String(adsetPayload.lifetimeBudget);
            if (adsetPayload.bidAmount !== undefined) adsetBody.bid_amount = String(adsetPayload.bidAmount);
            if (adsetPayload.bidAmount === undefined && adsetPayload.bidStrategy === undefined) {
                // Alguns ad accounts exigem bid value explícito (subcode 2490487).
                adsetBody.bid_amount = String(META_DEFAULT_ADSET_BID_AMOUNT);
            }
            if (adsetPayload.bidStrategy !== undefined) adsetBody.bid_strategy = String(adsetPayload.bidStrategy);
            if (adsetPayload.promotedObject !== undefined) adsetBody.promoted_object = adsetPayload.promotedObject;
            if (adsetPayload.startTime !== undefined) adsetBody.start_time = String(adsetPayload.startTime);
            if (adsetPayload.endTime !== undefined) adsetBody.end_time = String(adsetPayload.endTime);
            if (adsetPayload.attributionSpec !== undefined) adsetBody.attribution_spec = adsetPayload.attributionSpec;
            if (adsetPayload.destinationType !== undefined) adsetBody.destination_type = String(adsetPayload.destinationType);

            const createdAdset = await graphApiRequest({
                graphPath: `${asActId(accountId)}/adsets`,
                accessToken,
                method: 'POST',
                body: adsetBody
            });

            launch.adset = await loadMetaEntityById({
                id: createdAdset?.id || null,
                accessToken,
                fields: 'id,name,status,effective_status,campaign_id,daily_budget,lifetime_budget,billing_event,optimization_goal,start_time,end_time',
                fallback: { id: createdAdset?.id || null }
            });
        }

        const adsToCreate = adsPayload.length > 0
            ? adsPayload
            : (adPayload ? [adPayload] : []);

        if (adsToCreate.length > 0) {
            if (!launch.adset?.id) {
                throw buildServiceError('adset é obrigatório para criar anúncio (ad)', 400);
            }

            for (let index = 0; index < adsToCreate.length; index += 1) {
                const currentAdPayload = adsToCreate[index];
                const adStatus = toUpperOrDefault(currentAdPayload.status, 'PAUSED');
                const adName = normalizeText(
                    currentAdPayload.name ||
                    `${campaignResult.name || 'Campanha'} - Anúncio ${String(index + 1).padStart(2, '0')}`
                );
                if (!adName) throw buildServiceError('ad.name é obrigatório para criar anúncio', 400);

                let creative = null;
                if (currentAdPayload.creativeId) {
                    creative = { creative_id: String(currentAdPayload.creativeId) };
                } else if (currentAdPayload.objectStoryId) {
                    creative = { object_story_id: String(currentAdPayload.objectStoryId) };
                } else if (currentAdPayload.objectStorySpec && typeof currentAdPayload.objectStorySpec === 'object') {
                    creative = { object_story_spec: currentAdPayload.objectStorySpec };
                } else if (currentAdPayload.creative && typeof currentAdPayload.creative === 'object') {
                    creative = currentAdPayload.creative;
                }

                if (!creative) {
                    throw buildServiceError(
                        'ad.creativeId ou ad.objectStoryId ou ad.objectStorySpec é obrigatório para criar anúncio',
                        400
                    );
                }

                const adBody = {
                    name: adName,
                    adset_id: String(launch.adset.id),
                    status: adStatus,
                    creative
                };
                if (currentAdPayload.trackingSpecs !== undefined) adBody.tracking_specs = currentAdPayload.trackingSpecs;
                if (currentAdPayload.conversionDomain !== undefined) adBody.conversion_domain = String(currentAdPayload.conversionDomain);
                if (currentAdPayload.adLabels !== undefined) adBody.adlabels = currentAdPayload.adLabels;

                const createdAd = await graphApiRequest({
                    graphPath: `${asActId(accountId)}/ads`,
                    accessToken,
                    method: 'POST',
                    body: adBody
                });

                const savedAd = await loadMetaEntityById({
                    id: createdAd?.id || null,
                    accessToken,
                    fields: 'id,name,status,effective_status,adset_id,campaign_id,creative',
                    fallback: { id: createdAd?.id || null }
                });
                launch.ads.push(savedAd);
            }

            launch.ad = launch.ads[0] || null;

            try {
                await addMetaMemoryEntryForClient(clientId, {
                    type: 'traffic_launch',
                    source: 'meta_api_launch',
                    campaignId: launch.campaign?.id || null,
                    text: `Lançamento completo na Meta. Campaign: "${launch.campaign?.id || 'n/a'}", Adset: "${launch.adset?.id || 'n/a'}", Ads: "${launch.ads.map((item) => item?.id).filter(Boolean).join(', ') || 'n/a'}".`,
                    metadata: {
                        ad_account_id: accountId,
                        campaign_id: launch.campaign?.id || null,
                        adset_id: launch.adset?.id || null,
                        ad_id: launch.ad?.id || null,
                        ad_ids: launch.ads.map((item) => item?.id).filter(Boolean)
                    }
                });
            } catch {
                // memória é opcional
            }
        }
    } catch (error) {
        const existingDetails = error?.details && typeof error.details === 'object' ? error.details : {};
        error.details = {
            ...existingDetails,
            launch_state: {
                ad_account_id: accountId,
                campaign_id: launch.campaign?.id || null,
                adset_id: launch.adset?.id || null,
                ad_id: launch.ad?.id || null,
                ad_ids: launch.ads.map((item) => item?.id).filter(Boolean)
            }
        };
        throw error;
    }

    return {
        success: true,
        ad_account_id: accountId,
        launch
    };
}

function buildInsightsFetchParams(connection = {}, options = {}) {
    const accountId = normalizeAdAccountId(options.adAccountId || connection.ad_account_id);
    if (!accountId) {
        throw buildServiceError('adAccountId não definido. Informe no query/body ou configure no connect.', 400);
    }

    const fields = normalizeText(
        options.fields ||
        'campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,impressions,reach,clicks,spend,cpc,cpm,ctr,actions,cost_per_action_type,date_start,date_stop'
    );
    const level = normalizeText(options.level || 'campaign');
    const datePreset = normalizeText(options.datePreset || 'last_30d');
    const safeLimit = clampInt(options.limit, 1, 500, 100);
    const entityId = normalizeText(options.entityId || options.campaignId || options.adsetId || options.adId);

    const query = {
        fields,
        level,
        date_preset: datePreset,
        limit: safeLimit
    };

    if (options.timeIncrement !== undefined && options.timeIncrement !== null && options.timeIncrement !== '') {
        query.time_increment = String(options.timeIncrement);
    }

    if (Array.isArray(options.breakdowns) && options.breakdowns.length > 0) {
        query.breakdowns = options.breakdowns.join(',');
    }

    if (Array.isArray(options.actionBreakdowns) && options.actionBreakdowns.length > 0) {
        query.action_breakdowns = options.actionBreakdowns.join(',');
    }

    if (options.since || options.until) {
        query.time_range = {
            ...(options.since ? { since: String(options.since) } : {}),
            ...(options.until ? { until: String(options.until) } : {})
        };
    }

    if (options.after) {
        query.after = String(options.after);
    }

    const graphPath = entityId
        ? `${entityId}/insights`
        : `${asActId(accountId)}/insights`;

    return {
        accountId,
        level,
        graphPath,
        query
    };
}

export async function listMetaInsightsForClient(clientId, options = {}) {
    const clientRecord = getClientOrThrow(clientId);
    const { accessToken, connection } = getConnectedMetaToken(clientRecord);
    const {
        accountId,
        level,
        graphPath,
        query
    } = buildInsightsFetchParams(connection, options);

    const fetchAll = Boolean(options.fetchAll);
    const maxPages = clampInt(options.maxPages, 1, 100, 20);

    let response = await graphApiRequest({
        graphPath,
        accessToken,
        query
    });

    const data = [...(response?.data || [])];
    let fetchedPages = 1;

    while (fetchAll && fetchedPages < maxPages && response?.paging?.next) {
        const nextResponse = await graphApiAbsoluteRequest({
            absoluteUrl: response.paging.next,
            method: 'GET'
        });
        data.push(...(nextResponse?.data || []));
        response = nextResponse;
        fetchedPages += 1;
    }

    return {
        success: true,
        ad_account_id: accountId,
        level,
        fetched_pages: fetchedPages,
        data,
        paging: response?.paging || null
    };
}

export async function syncMetaInsightsForClient(clientId, options = {}) {
    getClientOrThrow(clientId);
    const syncRunId = makeId('sync');
    const startedAt = nowIso();

    const listResult = await listMetaInsightsForClient(clientId, {
        ...options,
        fetchAll: options.fetchAll !== false,
        maxPages: clampInt(options.maxPages, 1, 200, 30)
    });

    const normalizedRows = (listResult.data || []).map((row) =>
        normalizeInsightRow(row, {
            adAccountId: listResult.ad_account_id,
            level: listResult.level,
            syncRunId,
            fetchedAt: startedAt
        })
    );

    const insightsStore = await loadInsightsStore(clientId);
    const existingByKey = new Map((insightsStore.rows || []).map((row) => [row.row_key, row]));

    let inserted = 0;
    let updated = 0;

    for (const row of normalizedRows) {
        if (existingByKey.has(row.row_key)) {
            updated += 1;
        } else {
            inserted += 1;
        }
        existingByKey.set(row.row_key, row);
    }

    const nextRows = [...existingByKey.values()].sort((a, b) => {
        const aDate = String(a.date_start || '');
        const bDate = String(b.date_start || '');
        if (aDate !== bDate) return aDate.localeCompare(bDate);
        return String(a.row_key || '').localeCompare(String(b.row_key || ''));
    });

    const runLog = {
        id: syncRunId,
        started_at: startedAt,
        completed_at: nowIso(),
        ad_account_id: listResult.ad_account_id,
        level: listResult.level,
        fetched_pages: listResult.fetched_pages || 1,
        fetched_rows: normalizedRows.length,
        inserted,
        updated,
        options: {
            datePreset: options.datePreset || 'last_30d',
            since: options.since || null,
            until: options.until || null,
            entityId: options.entityId || options.campaignId || options.adsetId || options.adId || null
        }
    };

    insightsStore.rows = nextRows;
    insightsStore.sync_runs = [...(insightsStore.sync_runs || []), runLog];
    const persisted = await saveInsightsStore(clientId, insightsStore);

    return {
        success: true,
        sync_run: runLog,
        total_rows: persisted.rows.length,
        inserted,
        updated
    };
}

function resolveInsightsGroupKey(row, groupBy) {
    const type = String(groupBy || 'day_campaign').toLowerCase();
    const date = row.date_start || row.date_stop || 'unknown-date';
    const campaign = row.campaign_id || 'unknown-campaign';
    const adset = row.adset_id || 'unknown-adset';
    const ad = row.ad_id || 'unknown-ad';

    if (type === 'day') return date;
    if (type === 'campaign') return campaign;
    if (type === 'adset') return adset;
    if (type === 'ad') return ad;
    if (type === 'day_adset') return `${date}|${adset}`;
    if (type === 'day_ad') return `${date}|${ad}`;
    return `${date}|${campaign}`;
}

function inDateRange(row, { since = null, until = null } = {}) {
    const dateStart = String(row?.date_start || row?.date_stop || '').trim();
    if (!dateStart) return true;
    if (since && dateStart < String(since)) return false;
    if (until && dateStart > String(until)) return false;
    return true;
}

export async function getMetaInsightsSyncStatusForClient(clientId, { limitRuns = 20 } = {}) {
    getClientOrThrow(clientId);
    const store = await loadInsightsStore(clientId);
    const safeLimit = clampInt(limitRuns, 1, 200, 20);
    const runs = [...(store.sync_runs || [])]
        .sort((a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')))
        .slice(0, safeLimit);

    return {
        success: true,
        total_rows: (store.rows || []).length,
        total_sync_runs: (store.sync_runs || []).length,
        last_sync: runs[0] || null,
        runs
    };
}

export async function listNormalizedMetaMetricsForClient(clientId, options = {}) {
    getClientOrThrow(clientId);

    const store = await loadInsightsStore(clientId);
    const groupBy = String(options.groupBy || 'day_campaign').toLowerCase();
    const maxGroups = clampInt(options.limit, 1, 2000, 500);

    const filteredRows = (store.rows || []).filter((row) => {
        if (options.level && String(row.level || '').toLowerCase() !== String(options.level).toLowerCase()) return false;
        if (options.adAccountId && normalizeAdAccountId(row.ad_account_id) !== normalizeAdAccountId(options.adAccountId)) return false;
        if (options.campaignId && String(row.campaign_id || '') !== String(options.campaignId)) return false;
        if (options.adsetId && String(row.adset_id || '') !== String(options.adsetId)) return false;
        if (options.adId && String(row.ad_id || '') !== String(options.adId)) return false;
        return inDateRange(row, { since: options.since, until: options.until });
    });

    if (groupBy === 'raw') {
        const sortedRows = [...filteredRows]
            .sort((a, b) => {
                const aDate = String(a.date_start || '');
                const bDate = String(b.date_start || '');
                if (aDate !== bDate) return bDate.localeCompare(aDate);
                return String(b.fetched_at || '').localeCompare(String(a.fetched_at || ''));
            })
            .slice(0, maxGroups);

        const summary = makeMetricsAccumulator();
        for (const row of sortedRows) {
            mergeMetrics(summary, row.metrics || {});
        }

        return {
            success: true,
            group_by: 'raw',
            total_rows: sortedRows.length,
            summary: sanitizeMetrics(summary),
            rows: sortedRows
        };
    }

    const grouped = new Map();
    for (const row of filteredRows) {
        const key = resolveInsightsGroupKey(row, groupBy);
        const current = grouped.get(key) || {
            key,
            group_by: groupBy,
            date_start: row.date_start || null,
            date_stop: row.date_stop || null,
            campaign_id: row.campaign_id || null,
            campaign_name: row.campaign_name || null,
            adset_id: row.adset_id || null,
            adset_name: row.adset_name || null,
            ad_id: row.ad_id || null,
            ad_name: row.ad_name || null,
            level: row.level || null,
            ad_account_id: row.ad_account_id || null,
            rows_count: 0,
            metrics: makeMetricsAccumulator()
        };
        current.rows_count += 1;
        mergeMetrics(current.metrics, row.metrics || {});
        grouped.set(key, current);
    }

    const rows = [...grouped.values()]
        .sort((a, b) => {
            const aDate = String(a.date_start || '');
            const bDate = String(b.date_start || '');
            if (aDate !== bDate) return bDate.localeCompare(aDate);
            return String(a.key || '').localeCompare(String(b.key || ''));
        })
        .slice(0, maxGroups)
        .map((row) => ({
            ...row,
            metrics: sanitizeMetrics(row.metrics)
        }));

    const summary = makeMetricsAccumulator();
    for (const row of rows) {
        mergeMetrics(summary, row.metrics || {});
    }

    return {
        success: true,
        group_by: groupBy,
        total_groups: rows.length,
        source_rows: filteredRows.length,
        summary: sanitizeMetrics(summary),
        rows
    };
}

function makeCampaignBucket() {
    return {
        impressions: 0,
        reach: 0,
        clicks: 0,
        spend: 0,
        leads: 0,
        purchases: 0,
        add_to_cart: 0,
        initiate_checkout: 0,
        landing_page_view: 0,
        link_click: 0,
        messaging_conversations: 0
    };
}

function mergeCampaignBucket(bucket, metrics = {}) {
    const next = bucket || makeCampaignBucket();
    next.impressions += parseFiniteInt(metrics.impressions, 0);
    next.reach += parseFiniteInt(metrics.reach, 0);
    next.clicks += parseFiniteInt(metrics.clicks, 0);
    next.spend += parseFiniteNumber(metrics.spend, 0);
    next.leads += parseFiniteNumber(metrics.leads, 0);
    next.purchases += parseFiniteNumber(metrics.purchases, 0);
    next.add_to_cart += parseFiniteNumber(metrics.add_to_cart, 0);
    next.initiate_checkout += parseFiniteNumber(metrics.initiate_checkout, 0);
    next.landing_page_view += parseFiniteNumber(metrics.landing_page_view, 0);
    next.link_click += parseFiniteNumber(metrics.link_click, 0);
    next.messaging_conversations += parseFiniteNumber(metrics.messaging_conversations, 0);
    return next;
}

function computeCampaignKpis(bucket = {}) {
    const spend = parseFiniteNumber(bucket.spend, 0);
    const impressions = parseFiniteInt(bucket.impressions, 0);
    const clicks = parseFiniteInt(bucket.clicks, 0);
    const leads = parseFiniteNumber(bucket.leads, 0);
    const purchases = parseFiniteNumber(bucket.purchases, 0);

    const ctr = safeDivide(clicks * 100, impressions);
    const cpc = safeDivide(spend, clicks);
    const cpm = safeDivide(spend * 1000, impressions);
    const cpl = leads > 0 ? safeDivide(spend, leads) : null;
    const cpaPurchase = purchases > 0 ? safeDivide(spend, purchases) : null;

    return {
        spend: round(spend, 6),
        impressions,
        clicks,
        ctr: round(ctr, 6),
        cpc: round(cpc, 6),
        cpm: round(cpm, 6),
        leads: round(leads, 6),
        purchases: round(purchases, 6),
        cpl: cpl === null ? null : round(cpl, 6),
        cpa_purchase: cpaPurchase === null ? null : round(cpaPurchase, 6),
        conversion_rate: round(safeDivide(leads * 100, clicks), 6)
    };
}

export async function buildMetaAnalystReportForClient(clientId, options = {}) {
    getClientOrThrow(clientId);

    const lookbackDays = clampInt(options.lookbackDays, 3, 30, 7);
    const minSpend = parseFiniteNumber(options.minSpend, 20);
    const minImpressions = clampInt(options.minImpressions, 0, 100000000, 1000);
    const limitCampaigns = clampInt(options.limitCampaigns, 5, 200, 25);

    const normalized = await listNormalizedMetaMetricsForClient(clientId, {
        groupBy: 'day_campaign',
        level: options.level || 'campaign',
        adAccountId: options.adAccountId || null,
        campaignId: options.campaignId || null,
        since: options.since || null,
        until: options.until || null,
        limit: 5000
    });

    const rows = Array.isArray(normalized?.rows) ? normalized.rows : [];
    if (rows.length === 0) {
        return {
            success: true,
            report_generated_at: nowIso(),
            message: 'Sem dados suficientes para análise',
            diagnostics: [],
            recommendations: [],
            campaigns: []
        };
    }

    const allDates = [...new Set(rows.map((row) => String(row.date_start || '').slice(0, 10)).filter(Boolean))].sort();
    const analysisUntil = String(options.until || allDates[allDates.length - 1]);
    const recentSince = shiftDateIso(analysisUntil, -(lookbackDays - 1));
    const previousUntil = shiftDateIso(recentSince, -1);
    const previousSince = shiftDateIso(previousUntil, -(lookbackDays - 1));

    const campaigns = new Map();
    const overall = makeCampaignBucket();
    const recentTotals = makeCampaignBucket();
    const previousTotals = makeCampaignBucket();

    for (const row of rows) {
        const campaignId = String(row.campaign_id || row.campaign_name || 'unknown-campaign');
        const existing = campaigns.get(campaignId) || {
            campaign_id: row.campaign_id || null,
            campaign_name: row.campaign_name || 'Campanha sem nome',
            ad_account_id: row.ad_account_id || null,
            total: makeCampaignBucket(),
            recent: makeCampaignBucket(),
            previous: makeCampaignBucket()
        };

        mergeCampaignBucket(existing.total, row.metrics || {});
        mergeCampaignBucket(overall, row.metrics || {});

        const rowDate = String(row.date_start || '').slice(0, 10);
        if (isDateInRange(rowDate, recentSince, analysisUntil)) {
            mergeCampaignBucket(existing.recent, row.metrics || {});
            mergeCampaignBucket(recentTotals, row.metrics || {});
        }
        if (isDateInRange(rowDate, previousSince, previousUntil)) {
            mergeCampaignBucket(existing.previous, row.metrics || {});
            mergeCampaignBucket(previousTotals, row.metrics || {});
        }

        campaigns.set(campaignId, existing);
    }

    const campaignRows = [...campaigns.values()].map((campaign) => {
        const totalKpis = computeCampaignKpis(campaign.total);
        const recentKpis = computeCampaignKpis(campaign.recent);
        const previousKpis = computeCampaignKpis(campaign.previous);

        return {
            campaign_id: campaign.campaign_id,
            campaign_name: campaign.campaign_name,
            ad_account_id: campaign.ad_account_id,
            total: totalKpis,
            recent: recentKpis,
            previous: previousKpis,
            trends: {
                spend_change_pct: percentChange(recentKpis.spend, previousKpis.spend),
                ctr_change_pct: percentChange(recentKpis.ctr, previousKpis.ctr),
                cpc_change_pct: percentChange(recentKpis.cpc, previousKpis.cpc),
                cpl_change_pct:
                    recentKpis.cpl === null || previousKpis.cpl === null
                        ? null
                        : percentChange(recentKpis.cpl, previousKpis.cpl),
                conversion_rate_change_pct: percentChange(recentKpis.conversion_rate, previousKpis.conversion_rate)
            }
        };
    });

    const cplMedian = median(
        campaignRows
            .map((row) => row.total.cpl)
            .filter((value) => value !== null && value > 0)
    );

    const diagnostics = [];
    for (const campaign of campaignRows) {
        const total = campaign.total;
        const trends = campaign.trends;

        if (total.spend >= minSpend && total.leads <= 0 && total.purchases <= 0) {
            diagnostics.push({
                severity: 'critical',
                code: 'spend_without_results',
                campaign_id: campaign.campaign_id,
                campaign_name: campaign.campaign_name,
                message: 'Campanha com gasto sem geração de leads/compras.',
                evidence: {
                    spend: total.spend,
                    leads: total.leads,
                    purchases: total.purchases
                }
            });
        }

        if (trends.cpc_change_pct !== null && trends.cpc_change_pct >= 25 && campaign.recent.clicks >= 20) {
            diagnostics.push({
                severity: 'warning',
                code: 'cpc_rising',
                campaign_id: campaign.campaign_id,
                campaign_name: campaign.campaign_name,
                message: 'CPC subiu de forma relevante na janela recente.',
                evidence: {
                    cpc_recent: campaign.recent.cpc,
                    cpc_previous: campaign.previous.cpc,
                    change_pct: round(trends.cpc_change_pct, 2)
                }
            });
        }

        if (trends.ctr_change_pct !== null && trends.ctr_change_pct <= -20 && campaign.previous.impressions >= minImpressions) {
            diagnostics.push({
                severity: 'warning',
                code: 'ctr_drop',
                campaign_id: campaign.campaign_id,
                campaign_name: campaign.campaign_name,
                message: 'CTR caiu na janela recente.',
                evidence: {
                    ctr_recent: campaign.recent.ctr,
                    ctr_previous: campaign.previous.ctr,
                    change_pct: round(trends.ctr_change_pct, 2)
                }
            });
        }

        if (cplMedian !== null && total.cpl !== null && total.cpl > 0 && total.cpl <= cplMedian * 0.8 && total.leads > 0) {
            diagnostics.push({
                severity: 'info',
                code: 'efficient_campaign',
                campaign_id: campaign.campaign_id,
                campaign_name: campaign.campaign_name,
                message: 'Campanha eficiente para realocação de verba.',
                evidence: {
                    cpl: total.cpl,
                    median_cpl: round(cplMedian, 6),
                    leads: total.leads
                }
            });
        }
    }

    const criticalCount = diagnostics.filter((item) => item.severity === 'critical').length;
    const overallKpis = computeCampaignKpis(overall);
    const overallRecent = computeCampaignKpis(recentTotals);
    const overallPrevious = computeCampaignKpis(previousTotals);

    const recommendations = [];
    if (criticalCount > 0) {
        recommendations.push({
            priority: 'high',
            action: 'Reduzir ou pausar campanhas com gasto sem resultado e mover verba para campanhas eficientes.',
            why: `${criticalCount} campanha(s) consumindo verba sem conversão detectada.`,
            expected_impact: 'Redução de desperdício e melhora de CPL/CPA agregado.'
        });
    }

    if (overallKpis.ctr < 1) {
        recommendations.push({
            priority: 'medium',
            action: 'Executar testes de criativos (3-5 variações) com foco em gancho e oferta.',
            why: `CTR médio global baixo (${overallKpis.ctr}%).`,
            expected_impact: 'Aumento de tráfego qualificado e menor CPC.'
        });
    }

    if (overallKpis.ctr >= 1 && overallKpis.conversion_rate < 2) {
        recommendations.push({
            priority: 'medium',
            action: 'Otimizar LP/formulário e mensagem de pré-venda.',
            why: `CTR aceitável (${overallKpis.ctr}%) com conversão baixa (${overallKpis.conversion_rate}%).`,
            expected_impact: 'Melhor taxa de conversão e redução de CPL.'
        });
    }

    if (recommendations.length === 0) {
        recommendations.push({
            priority: 'low',
            action: 'Manter estratégia atual e monitorar variações de CPC/CTR diariamente.',
            why: 'Sem anomalias críticas na janela analisada.',
            expected_impact: 'Estabilidade operacional e detecção precoce de desvios.'
        });
    }

    const topCampaigns = [...campaignRows]
        .sort((a, b) => b.total.spend - a.total.spend)
        .slice(0, limitCampaigns);

    return {
        success: true,
        report_generated_at: nowIso(),
        period: {
            since: options.since || allDates[0] || null,
            until: analysisUntil,
            recent_window: {
                since: recentSince,
                until: analysisUntil,
                days: lookbackDays
            },
            previous_window: {
                since: previousSince,
                until: previousUntil,
                days: lookbackDays
            }
        },
        parameters: {
            ad_account_id: options.adAccountId || null,
            lookback_days: lookbackDays,
            min_spend: minSpend,
            min_impressions: minImpressions
        },
        totals: {
            overall: overallKpis,
            recent: overallRecent,
            previous: overallPrevious
        },
        diagnostics,
        recommendations,
        campaigns: topCampaigns,
        meta: {
            rows_analyzed: rows.length,
            campaigns_analyzed: campaignRows.length
        }
    };
}

function buildDeterministicAnalystSummary(report = {}) {
    const diagnostics = Array.isArray(report?.diagnostics) ? report.diagnostics : [];
    const recommendations = Array.isArray(report?.recommendations) ? report.recommendations : [];
    const totals = report?.totals?.overall || {};
    const topCampaign = Array.isArray(report?.campaigns) && report.campaigns.length > 0
        ? report.campaigns[0]
        : null;

    const healthLabel = diagnostics.some((item) => item.severity === 'critical')
        ? 'atenção imediata'
        : diagnostics.some((item) => item.severity === 'warning')
            ? 'atenção moderada'
            : 'estável';

    const executiveSummary = [
        `Saúde geral da mídia: ${healthLabel}.`,
        totals.spend ? `Investimento acumulado analisado: R$ ${Number(totals.spend || 0).toFixed(2)}.` : null,
        totals.leads ? `Leads captados: ${Number(totals.leads || 0).toFixed(0)}.` : null,
        totals.ctr ? `CTR médio: ${Number(totals.ctr || 0).toFixed(2)}%.` : null,
        topCampaign?.campaign_name ? `Campanha com maior investimento: ${topCampaign.campaign_name}.` : null
    ].filter(Boolean).join(' ');

    const findings = diagnostics.slice(0, 5).map((item) => ({
        severity: item.severity,
        code: item.code,
        campaign_id: item.campaign_id || null,
        campaign_name: item.campaign_name || null,
        message: item.message
    }));

    const recommendedActions = recommendations.slice(0, 5).map((item) => ({
        priority: item.priority,
        action: item.action,
        why: item.why,
        expected_impact: item.expected_impact
    }));

    const testHypotheses = [];
    if (Number(totals.ctr || 0) < 1) {
        testHypotheses.push('Testar 3 novas variações de criativo com ganchos mais fortes e promessa mais explícita.');
    }
    if (Number(totals.conversion_rate || 0) < 2) {
        testHypotheses.push('Reduzir fricção da LP e alinhar melhor headline, CTA e oferta com o criativo vencedor.');
    }
    if (diagnostics.some((item) => item.code === 'spend_without_results')) {
        testHypotheses.push('Pausar campanhas com gasto sem conversão e redistribuir verba para campanhas com leads ou CTR superior.');
    }

    const budgetMoves = diagnostics
        .filter((item) => item.code === 'efficient_campaign' || item.code === 'spend_without_results')
        .slice(0, 5)
        .map((item) => ({
            campaign_id: item.campaign_id || null,
            campaign_name: item.campaign_name || null,
            move: item.code === 'efficient_campaign' ? 'considerar aumento gradual de verba' : 'considerar redução ou pausa'
        }));

    return {
        success: true,
        report_generated_at: report?.report_generated_at || nowIso(),
        source: 'deterministic_fallback',
        executive_summary: executiveSummary || 'Sem dados suficientes para montar um resumo executivo.',
        findings,
        recommended_actions: recommendedActions,
        test_hypotheses: testHypotheses,
        budget_moves: budgetMoves,
        report_reference: {
            diagnostics: diagnostics.length,
            recommendations: recommendations.length,
            campaigns: Array.isArray(report?.campaigns) ? report.campaigns.length : 0
        }
    };
}

export async function buildMetaAnalystSummaryForClient(clientId, options = {}) {
    const report = await buildMetaAnalystReportForClient(clientId, options);
    const fallback = buildDeterministicAnalystSummary(report);

    if (!OPENAI_API_KEY) {
        return fallback;
    }

    try {
        const client = getOpenAIClient();
        const prompt = [
            {
                role: 'system',
                content: 'Você é um analista de tráfego pago da Taskdun. Resuma o relatório de forma executiva, objetiva e acionável. Nunca contradiga os dados estruturados recebidos. Responda APENAS em JSON válido.'
            },
            {
                role: 'user',
                content: JSON.stringify({
                    instruction: 'Gerar executive_summary, findings, recommended_actions, test_hypotheses e budget_moves com base no relatório abaixo. Mantenha no máximo 5 itens por lista.',
                    report
                })
            }
        ];

        const raw = await client.responses.create({
            model: META_ANALYST_SUMMARY_MODEL,
            input: prompt,
            max_output_tokens: 900
        });
        const text = extractResponseText(raw).trim();
        const parsed = JSON.parse(text);

        return {
            success: true,
            report_generated_at: report?.report_generated_at || nowIso(),
            source: 'openai',
            executive_summary: String(parsed?.executive_summary || fallback.executive_summary),
            findings: Array.isArray(parsed?.findings) ? parsed.findings.slice(0, 5) : fallback.findings,
            recommended_actions: Array.isArray(parsed?.recommended_actions)
                ? parsed.recommended_actions.slice(0, 5)
                : fallback.recommended_actions,
            test_hypotheses: Array.isArray(parsed?.test_hypotheses)
                ? parsed.test_hypotheses.slice(0, 5)
                : fallback.test_hypotheses,
            budget_moves: Array.isArray(parsed?.budget_moves)
                ? parsed.budget_moves.slice(0, 5)
                : fallback.budget_moves,
            report_reference: fallback.report_reference
        };
    } catch {
        return fallback;
    }
}

export async function addMetaMemoryEntryForClient(clientId, payload = {}) {
    getClientOrThrow(clientId);

    const text = normalizeText(payload.text);
    if (!text || text.length < 10) {
        throw buildServiceError('text é obrigatório e deve ter ao menos 10 caracteres', 400);
    }

    const embeddings = await createEmbeddings([text]);
    const embedding = embeddings[0] || null;
    if (!embedding) {
        throw buildServiceError('Não foi possível gerar embedding para a memória', 500);
    }

    const memoryStore = await loadMemoryStore(clientId);
    const item = {
        id: makeId('mem'),
        type: normalizeText(payload.type || 'strategy_note').toLowerCase(),
        source: normalizeText(payload.source || 'manual').toLowerCase(),
        campaign_id: payload.campaignId ? String(payload.campaignId) : null,
        text,
        metadata: payload.metadata && typeof payload.metadata === 'object' ? payload.metadata : {},
        created_at: nowIso(),
        embedding
    };

    memoryStore.items.push(item);
    await saveMemoryStore(clientId, memoryStore);

    return {
        success: true,
        item: stripEmbedding(item),
        total: memoryStore.items.length
    };
}

export async function addMetaKnowledgeDocumentsForClient(clientId, { documents = [], source = 'rag_upload' } = {}) {
    getClientOrThrow(clientId);

    if (!Array.isArray(documents) || documents.length === 0) {
        throw buildServiceError('documents (array) é obrigatório para indexação RAG', 400);
    }

    const normalizedDocs = documents
        .map((doc) => ({
            title: normalizeText(doc?.title || doc?.name || ''),
            source: normalizeText(doc?.source || source || 'rag_upload'),
            text: normalizeText(doc?.text || doc?.content || '')
        }))
        .filter((doc) => doc.text.length >= 20)
        .slice(0, 100);

    if (normalizedDocs.length === 0) {
        throw buildServiceError('Nenhum documento válido (texto com ao menos 20 caracteres) foi recebido', 400);
    }

    const embeddings = await createEmbeddings(normalizedDocs.map((doc) => doc.text));
    if (embeddings.length !== normalizedDocs.length) {
        throw buildServiceError('Falha ao gerar embeddings para todos os documentos', 500);
    }

    const memoryStore = await loadMemoryStore(clientId);
    const inserted = [];
    for (let i = 0; i < normalizedDocs.length; i += 1) {
        const doc = normalizedDocs[i];
        const item = {
            id: makeId('rag'),
            type: 'rag_knowledge',
            source: doc.source,
            campaign_id: null,
            title: doc.title || null,
            text: doc.text,
            metadata: {
                title: doc.title || null
            },
            created_at: nowIso(),
            embedding: embeddings[i]
        };
        inserted.push(item);
        memoryStore.items.push(item);
    }

    await saveMemoryStore(clientId, memoryStore);

    return {
        success: true,
        inserted: inserted.length,
        total: memoryStore.items.length,
        items: inserted.map(stripEmbedding)
    };
}

export async function listMetaMemoryForClient(clientId, { type = null, limit = 50 } = {}) {
    getClientOrThrow(clientId);
    const safeLimit = clampInt(limit, 1, 500, 50);
    const normalizedType = normalizeText(type || '').toLowerCase();

    const memoryStore = await loadMemoryStore(clientId);
    const items = (memoryStore.items || [])
        .filter((item) => !normalizedType || String(item.type || '').toLowerCase() === normalizedType)
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
        .slice(0, safeLimit)
        .map(stripEmbedding);

    return {
        success: true,
        total: items.length,
        items
    };
}

export async function searchMetaMemoryForClient(clientId, { query, topK = 5, minScore = 0.45, types = [] } = {}) {
    getClientOrThrow(clientId);

    const normalizedQuery = normalizeText(query);
    if (!normalizedQuery || normalizedQuery.length < 2) {
        throw buildServiceError('query é obrigatória para busca de memória', 400);
    }

    const safeTopK = clampInt(topK, 1, 30, 5);
    const threshold = Number.isFinite(Number(minScore)) ? Number(minScore) : 0.45;
    const normalizedTypes = Array.isArray(types)
        ? types.map((item) => normalizeText(item).toLowerCase()).filter(Boolean)
        : [];

    const memoryStore = await loadMemoryStore(clientId);
    const scopedItems = (memoryStore.items || []).filter((item) => {
        if (normalizedTypes.length === 0) return true;
        return normalizedTypes.includes(String(item.type || '').toLowerCase());
    });

    if (scopedItems.length === 0) {
        return {
            success: true,
            query: normalizedQuery,
            total: 0,
            items: []
        };
    }

    const queryEmbedding = (await createEmbeddings([normalizedQuery]))[0];
    if (!queryEmbedding) {
        throw buildServiceError('Não foi possível gerar embedding da consulta', 500);
    }

    const scored = scopedItems
        .map((item) => {
            const semanticScore = cosineSimilarity(queryEmbedding, item.embedding);
            const keywordScore = lexicalScore(normalizedQuery, item.text);
            const score = Math.max(semanticScore, keywordScore);
            return {
                ...item,
                score: Number(score.toFixed(6))
            };
        })
        .filter((item) => item.score >= threshold)
        .sort((a, b) => b.score - a.score)
        .slice(0, safeTopK)
        .map((item) => {
            const safeItem = stripEmbedding(item);
            safeItem.score = item.score;
            return safeItem;
        });

    return {
        success: true,
        query: normalizedQuery,
        total: scored.length,
        items: scored
    };
}
