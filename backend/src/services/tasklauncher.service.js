'use strict';

/**
 * TASKLAUNCHER — Ponte determinística entre a orquestração Taskdun
 * (task_mapping + P.E.N.S.E. + TVID + savedImages + task_pages) e o
 * payload esperado por launchMetaCampaignForClient em meta-ads.service.js.
 *
 * Este módulo NÃO chama a API da Meta. Ele apenas:
 *   1. Lê o cliente salvo no storage
 *   2. Monta um objeto { adAccountId, campaign, adset, ad } válido
 *   3. Devolve o payload pronto para ser enviado à API
 *
 * O envio efetivo fica a cargo de launchMetaCampaignForClient (que já existe).
 *
 * Fluxo de uso (futuro endpoint):
 *   const preview = previewMetaLaunchPayload(clientId)
 *   ...confirmação do cliente (Task Coins)...
 *   await launchMetaCampaignForClient(clientId, preview.payload)
 */

import { loadClient } from './storage.service.js';

// ---------- Constantes ----------

const META_DAILY_BUDGET_MIN_CENTS = 600;    // R$ 6,00 mínimo por dia (Meta)
const META_DAILY_BUDGET_DEFAULT_CENTS = 2000; // R$ 20,00 fallback seguro
const PUBLIC_BASE_URL_FALLBACK = 'https://taskdun.com';
const PUBLIC_ASSET_BASE_URL_FALLBACK = 'https://api.taskdun.com.br';

const OBJECTIVE_MAP = {
    'captar leads': {
        objective: 'OUTCOME_LEADS',
        optimizationGoal: 'LEAD_GENERATION',
        billingEvent: 'IMPRESSIONS',
        ctaType: 'LEARN_MORE'
    },
    'vender diretamente': {
        objective: 'OUTCOME_SALES',
        optimizationGoal: 'OFFSITE_CONVERSIONS',
        billingEvent: 'IMPRESSIONS',
        ctaType: 'SHOP_NOW'
    },
    'aumentar minha visibilidade': {
        objective: 'OUTCOME_AWARENESS',
        optimizationGoal: 'REACH',
        billingEvent: 'IMPRESSIONS',
        ctaType: 'LEARN_MORE'
    },
    'aumentar meu número de seguidores': {
        objective: 'OUTCOME_ENGAGEMENT',
        optimizationGoal: 'POST_ENGAGEMENT',
        billingEvent: 'IMPRESSIONS',
        ctaType: 'LIKE_PAGE'
    },
    'aumentar o número de visitantes no meu site': {
        objective: 'OUTCOME_TRAFFIC',
        optimizationGoal: 'LINK_CLICKS',
        billingEvent: 'IMPRESSIONS',
        ctaType: 'LEARN_MORE'
    }
};

const OBJECTIVE_DEFAULT = {
    objective: 'OUTCOME_TRAFFIC',
    optimizationGoal: 'LINK_CLICKS',
    billingEvent: 'IMPRESSIONS',
    ctaType: 'LEARN_MORE'
};

// ---------- Helpers ----------

function buildError(message, status = 400, details = null) {
    const err = new Error(message);
    err.status = status;
    if (details) err.details = details;
    return err;
}

function trimText(value) {
    return String(value ?? '').trim();
}

function clamp(value, min, max) {
    if (!Number.isFinite(value)) return min;
    return Math.min(Math.max(value, min), max);
}

function normalizeKey(value) {
    return trimText(value).toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Converte texto de orçamento ("R$ 50", "50,00", "50 reais", "R$ 50/dia") em centavos.
 * Aplica mínimo da Meta (R$ 6,00/dia = 600 cents).
 */
export function parseDailyBudgetToCents(rawValue) {
    if (rawValue === null || rawValue === undefined) return META_DAILY_BUDGET_DEFAULT_CENTS;

    if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
        const cents = Math.round(rawValue * 100);
        return Math.max(cents, META_DAILY_BUDGET_MIN_CENTS);
    }

    const text = trimText(rawValue).toLowerCase();
    if (!text) return META_DAILY_BUDGET_DEFAULT_CENTS;

    // Captura o primeiro número com opcional vírgula/ponto decimal
    const match = text.match(/(\d+(?:[.,]\d{1,2})?)/);
    if (!match) return META_DAILY_BUDGET_DEFAULT_CENTS;

    const normalized = match[1].replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(normalized);
    if (!Number.isFinite(parsed) || parsed <= 0) return META_DAILY_BUDGET_DEFAULT_CENTS;

    const cents = Math.round(parsed * 100);
    return Math.max(cents, META_DAILY_BUDGET_MIN_CENTS);
}

/**
 * Mapeia um dos 5 valores do SELECT objetivo_campanha para os parâmetros da Meta.
 */
export function mapObjectiveToMeta(objetivoCampanha) {
    const key = normalizeKey(objetivoCampanha);
    if (OBJECTIVE_MAP[key]) return { ...OBJECTIVE_MAP[key], raw: objetivoCampanha, matched: true };
    return { ...OBJECTIVE_DEFAULT, raw: objetivoCampanha, matched: false };
}

/**
 * Targeting Advantage+ compatível, amplo por padrão.
 * A Meta prefere targeting amplo — micro-segmentação baseada em texto livre
 * raramente converte melhor hoje que o algoritmo amplo.
 */
export function buildTargetingFromFiltroOuro(_filtroOuro, _cartaMagna) {
    return {
        geo_locations: {
            countries: ['BR'],
            location_types: ['home', 'recent']
        },
        age_min: 25,
        age_max: 55,
        genders: [0], // 0 = todos
        targeting_automation: {
            advantage_audience: 1
        },
        publisher_platforms: ['facebook', 'instagram'],
        facebook_positions: ['feed', 'story'],
        instagram_positions: ['stream', 'story', 'explore', 'reels']
    };
}

/**
 * Seleciona o primeiro card dos 4 gerados pela orquestração — fallback progressivo
 * entre PENSE.Parte_II.cards, tvid.parte_iv_criativos.cards etc.
 */
function extractFirstCard(penseData, tvidData) {
    const sourcePense = (penseData?.PENSE && typeof penseData.PENSE === 'object')
        ? penseData.PENSE
        : (penseData || {});

    const candidates = [
        sourcePense?.Parte_II?.cards_redes_sociais,
        sourcePense?.Parte_II?.cards,
        sourcePense?.parte_ii_kit_execucao?.cards_redes_sociais,
        sourcePense?.parte_ii_kit_execucao?.cards,
        sourcePense?.parte_ii?.cards_redes_sociais,
        sourcePense?.parte_ii?.cards,
        sourcePense?.cards_redes_sociais,
        sourcePense?.cards,
        tvidData?.parte_iv_criativos?.cards
    ];

    for (const candidate of candidates) {
        if (!candidate) continue;
        if (Array.isArray(candidate) && candidate.length > 0) {
            const first = candidate.find(c => c && typeof c === 'object');
            if (first) return first;
        }
        if (typeof candidate === 'object') {
            const firstValue = Object.values(candidate).find(c => c && typeof c === 'object');
            if (firstValue) return firstValue;
        }
    }

    return null;
}

/**
 * Extrai os textos do card escolhido.
 */
function extractCardCopy(card) {
    if (!card || typeof card !== 'object') {
        return { headline: '', body: '', description: '' };
    }

    const headline = trimText(
        card.headline ||
        card.titulo ||
        card.title ||
        card.card_name ||
        card.nome
    );

    const body = trimText(
        card.legenda ||
        card.copy ||
        card.corpo ||
        card.descricao_longa ||
        card.texto ||
        card.body
    );

    const description = trimText(
        card.subtitulo ||
        card.descricao ||
        card.description ||
        card.subtitle
    );

    return {
        headline: headline.slice(0, 255),
        body: (body || headline).slice(0, 500),
        description: (description || '').slice(0, 200)
    };
}

/**
 * Resolve a URL pública da landing page do cliente.
 * Fallback: PUBLIC_BASE_URL_FALLBACK/p/<clientId>.
 */
function resolveLandingUrl(clientRecord) {
    const outputs = clientRecord?.outputs || {};
    const taskPagesData = outputs?.task_pages?.data || outputs?.task_pages || {};
    const metadata = clientRecord?.metadata || {};

    const candidates = [
        taskPagesData?.public_url,
        taskPagesData?.publicUrl,
        taskPagesData?.landing_url,
        taskPagesData?.landingUrl,
        taskPagesData?.url,
        metadata?.task_pages?.public_url,
        metadata?.task_pages?.publicUrl,
        metadata?.public_url
    ];

    for (const candidate of candidates) {
        const text = trimText(candidate);
        if (text && /^https?:\/\//i.test(text)) return text;
    }

    const base = trimText(process.env.PUBLIC_BASE_URL) || PUBLIC_BASE_URL_FALLBACK;
    return `${base.replace(/\/+$/, '')}/p/${clientRecord?.id || clientRecord?.client_id || 'cliente'}`;
}

/**
 * Monta o object_story_spec (single image link ad).
 *
 * Requer pelo menos um de:
 *   - imageHash (já existente no Ad Account)
 *   - imageUrl (será enviado ao /act_X/adimages antes do lançamento)
 * Também exige pageId (Facebook Page do cliente) para publicar como post.
 */
export function buildCreativeSpec({
    headline,
    body,
    description,
    imageHash,
    imageUrl,
    landingUrl,
    pageId,
    instagramActorId,
    ctaType
}) {
    if (!pageId) {
        throw buildError('pageId é obrigatório para montar o creative spec', 400);
    }
    if (!imageHash && !imageUrl) {
        throw buildError('imageHash ou imageUrl é obrigatório para montar o creative', 400);
    }
    if (!landingUrl) {
        throw buildError('landingUrl é obrigatório para montar o creative', 400);
    }

    const linkData = {
        message: body || headline || '',
        name: headline || '',
        description: description || '',
        link: landingUrl,
        call_to_action: {
            type: ctaType || 'LEARN_MORE',
            value: { link: landingUrl }
        }
    };

    if (imageHash) {
        linkData.image_hash = imageHash;
    } else {
        linkData.picture = imageUrl;
    }

    const spec = {
        page_id: String(pageId),
        link_data: linkData
    };

    if (instagramActorId) {
        spec.instagram_actor_id = String(instagramActorId);
    }

    return spec;
}

/**
 * Seleciona a imagem "principal" entre as savedImages.
 * Retorna shape { url, localPath, card, headline }.
 */
function pickPrimaryImage(savedImages) {
    if (!Array.isArray(savedImages) || savedImages.length === 0) return null;
    const saved = savedImages.filter(img => img && img.status === 'saved' && (img.url || img.localPath));
    if (saved.length === 0) return null;

    // Preferência: card de CTA > E.D. > primeiro saved
    const byPreference = (token) =>
        saved.find(img => String(img.card || '').toLowerCase().includes(token));

    return byPreference('cta') || byPreference('e.d') || byPreference('ed') || saved[0];
}

function absolutizeAssetUrl(rawValue) {
    const value = trimText(rawValue);
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    if (!value.startsWith('/')) return value;

    const base = trimText(process.env.PUBLIC_ASSET_BASE_URL) || PUBLIC_ASSET_BASE_URL_FALLBACK;
    return `${base.replace(/\/+$/, '')}${value}`;
}

function normalizeObjectCollection(collection) {
    if (Array.isArray(collection)) {
        return collection.filter((item) => item && typeof item === 'object');
    }
    if (collection && typeof collection === 'object') {
        return Object.values(collection).filter((item) => item && typeof item === 'object');
    }
    return [];
}

function extractCardsCollection(penseData, tvidData) {
    const sourcePense = (penseData?.PENSE && typeof penseData.PENSE === 'object')
        ? penseData.PENSE
        : (penseData || {});

    const candidates = [
        sourcePense?.Parte_II?.cards_redes_sociais,
        sourcePense?.Parte_II?.cards,
        sourcePense?.parte_ii_kit_execucao?.cards_redes_sociais,
        sourcePense?.parte_ii_kit_execucao?.cards,
        sourcePense?.parte_ii?.cards_redes_sociais,
        sourcePense?.parte_ii?.cards,
        sourcePense?.cards_redes_sociais,
        sourcePense?.cards,
        tvidData?.parte_iv_criativos?.cards
    ];

    for (const candidate of candidates) {
        const normalized = normalizeObjectCollection(candidate);
        if (normalized.length > 0) return normalized;
    }

    return [];
}

function extractImageCandidates(savedImages, tvidData) {
    const fromOutputs = Array.isArray(savedImages)
        ? savedImages.filter((item) => item && (item.url || item.imagem_url || item.localPath))
        : [];
    if (fromOutputs.length > 0) return fromOutputs;

    const fromTvid = normalizeObjectCollection(tvidData?.parte_iv_criativos?.prompts_ia)
        .filter((item) => item.imagem_url || item.url);
    return fromTvid;
}

function normalizeSelectedCreativeIds(rawValue, availableIds = []) {
    const incoming = Array.isArray(rawValue)
        ? rawValue
        : typeof rawValue === 'string'
            ? rawValue.split(',')
            : [];

    const normalized = [...new Set(
        incoming
            .map((item) => Number.parseInt(String(item), 10))
            .filter((item) => Number.isInteger(item) && item > 0)
    )];

    if (normalized.length > 0) return normalized;
    return availableIds.slice(0, 4);
}

function buildCreativeCandidates({
    penseData,
    tvidData,
    savedImages,
    companyName,
    landingUrl,
    pageId,
    instagramActorId,
    ctaType,
    imageHashById = {},
    imageUrlById = {}
}) {
    const cards = extractCardsCollection(penseData, tvidData);
    const images = extractImageCandidates(savedImages, tvidData);
    const total = Math.max(cards.length, images.length);
    const candidates = [];

    for (let index = 0; index < total; index += 1) {
        const card = cards[index] || {};
        const image = images[index] || {};
        const id = index + 1;
        const copy = extractCardCopy(card);
        const title = trimText(card.nome || card.title || image.card || image.title || `Criativo ${id}`);
        const imageHash = trimText(imageHashById[id]) || trimText(image.imageHash) || null;
        const imageUrl = imageHash
            ? null
            : absolutizeAssetUrl(
                trimText(imageUrlById[id]) ||
                trimText(image.url) ||
                trimText(image.imagem_url) ||
                trimText(image.imageUrl)
            ) || null;

        const missingForCreative = [];
        if (!pageId) missingForCreative.push('pageId');
        if (!landingUrl) missingForCreative.push('landingUrl');
        if (!imageHash && !imageUrl) missingForCreative.push('imageHash_ou_imageUrl');

        let objectStorySpec = null;
        if (missingForCreative.length === 0) {
            objectStorySpec = buildCreativeSpec({
                headline: copy.headline || title || companyName,
                body: copy.body || copy.headline || title || companyName,
                description: copy.description,
                imageHash,
                imageUrl,
                landingUrl,
                pageId,
                instagramActorId,
                ctaType
            });
        }

        candidates.push({
            id,
            title: title || `Criativo ${id}`,
            copy,
            image: {
                url: imageUrl,
                localPath: trimText(image.localPath || image.imagem_local_path) || null,
                card: trimText(image.card) || null
            },
            ready: missingForCreative.length === 0,
            missingForCreative,
            objectStorySpec
        });
    }

    return candidates;
}

/**
 * Monta o payload completo { adAccountId, campaign, adset, ad } a partir do
 * cliente salvo. Requer que pageId/instagramActorId/imageHash já tenham sido
 * resolvidos pela camada de orquestração (ou passados explicitamente via options).
 *
 * options:
 *   - adAccountId?: string
 *   - pageId?: string
 *   - instagramActorId?: string
 *   - imageHash?: string           (se já uploaded)
 *   - imageUrl?: string            (se ainda não uploaded — endpoint fará upload)
 *   - landingUrl?: string          (override)
 *   - launchStatus?: 'PAUSED' | 'ACTIVE'
 */
export function buildMetaLaunchPayload(clientId, options = {}) {
    if (!clientId) throw buildError('clientId é obrigatório', 400);

    const loaded = loadClient(clientId);
    if (!loaded?.success || !loaded.client) {
        throw buildError('Cliente não encontrado', 404);
    }
    const clientRecord = loaded.client;

    const taskMapping = clientRecord.task_mapping || {};
    const outputs = clientRecord.outputs || {};
    const storedMediaPlan = clientRecord.media_plan || {};
    const penseData = outputs?.pense?.data || outputs?.pense || clientRecord?.pense || {};
    const tvidData = outputs?.tvid?.data || outputs?.tvid || clientRecord?.tvid || {};
    const savedImages = outputs?.images || clientRecord?.images || [];

    // 1. Objetivo
    const objetivoRaw = taskMapping.objetivo_campanha;
    const objectiveMap = mapObjectiveToMeta(objetivoRaw);

    // 2. Orçamento
    const budgetSource =
        options.dailyBudgetOverride ??
        options.dailyBudget ??
        storedMediaPlan.daily_budget ??
        taskMapping.orcamento_diario;
    const dailyBudgetCents = parseDailyBudgetToCents(budgetSource);

    // 3. Targeting
    const sourcePense = (penseData?.PENSE && typeof penseData.PENSE === 'object')
        ? penseData.PENSE
        : penseData;
    const cartaMagna = sourcePense?.parte_i_carta_magna || sourcePense?.Parte_I || {};
    const targeting = buildTargetingFromFiltroOuro(taskMapping.filtro_ouro, cartaMagna);

    // 4. Nomes
    const empresa = trimText(
        clientRecord.display_name ||
        clientRecord.nome_empresa ||
        clientRecord.name ||
        'Cliente'
    );
    const campaignName = `Taskdun Launch - ${empresa}`.slice(0, 95);

    const landingUrl = trimText(options.landingUrl || storedMediaPlan.landing_url) || resolveLandingUrl(clientRecord);
    const pageId = trimText(options.pageId || storedMediaPlan.page_id) || null;
    const instagramActorId = trimText(options.instagramActorId || storedMediaPlan.instagram_actor_id) || null;
    const adAccountId = trimText(options.adAccountId || clientRecord?.integrations?.meta_ads?.ad_account_id) || null;

    const launchStatus = trimText(options.launchStatus).toUpperCase() || 'PAUSED';
    const normalizedStatus = ['PAUSED', 'ACTIVE'].includes(launchStatus) ? launchStatus : 'PAUSED';
    const creativeCandidates = buildCreativeCandidates({
        penseData,
        tvidData,
        savedImages,
        companyName: empresa,
        landingUrl,
        pageId,
        instagramActorId,
        ctaType: objectiveMap.ctaType,
        imageHashById: options.imageHashById || {},
        imageUrlById: options.imageUrlById || {}
    });
    const availableIds = creativeCandidates.map((candidate) => candidate.id);
    const selectedCreativeIds = normalizeSelectedCreativeIds(
        options.selectedCreativeIds || storedMediaPlan.selected_creative_ids,
        availableIds
    ).slice(0, 4);
    const selectedCreatives = creativeCandidates.filter((candidate) => selectedCreativeIds.includes(candidate.id));
    const selectedForPayload = selectedCreatives.length > 0
        ? selectedCreatives
        : creativeCandidates.slice(0, 1);

    const ads = selectedForPayload
        .filter((candidate) => candidate.ready && candidate.objectStorySpec)
        .map((candidate, index) => ({
            id: candidate.id,
            name: `${campaignName} - Criativo ${String(index + 1).padStart(2, '0')}`.slice(0, 95),
            status: normalizedStatus,
            objectStorySpec: candidate.objectStorySpec
        }));

    const missingForLaunch = [...new Set([
        ...(!adAccountId ? ['adAccountId'] : []),
        ...(selectedForPayload.length === 0 ? ['selectedCreativeIds'] : []),
        ...selectedForPayload.flatMap((candidate) => candidate.missingForCreative)
    ])];

    const payload = {
        adAccountId,
        campaign: {
            name: campaignName,
            objective: objectiveMap.objective,
            status: normalizedStatus,
            specialAdCategories: [],
            isAdsetBudgetSharingEnabled: false,
            buyingType: 'AUCTION'
        },
        adset: {
            name: `${campaignName} - Adset 01`.slice(0, 95),
            status: normalizedStatus,
            billingEvent: objectiveMap.billingEvent,
            optimizationGoal: objectiveMap.optimizationGoal,
            targeting,
            dailyBudget: dailyBudgetCents
        },
        ads,
        ad: ads[0] || null
    };

    return {
        payload,
        meta: {
            objective: objectiveMap,
            dailyBudgetCents,
            dailyBudgetHuman: `R$ ${(dailyBudgetCents / 100).toFixed(2).replace('.', ',')}`,
            landingUrl,
            pageId,
            instagramActorId,
            adAccountId,
            selectedCreativeIds: selectedForPayload.map((candidate) => candidate.id),
            creatives: creativeCandidates.map((candidate) => ({
                id: candidate.id,
                title: candidate.title,
                headline: candidate.copy.headline,
                body: candidate.copy.body,
                image: candidate.image,
                ready: candidate.ready,
                missingForCreative: candidate.missingForCreative,
                selected: selectedForPayload.some((item) => item.id === candidate.id)
            })),
            missingForLaunch,
            ready: missingForLaunch.length === 0 && ads.length > 0
        }
    };
}

/**
 * Versão "dry run" — igual a buildMetaLaunchPayload, mas deixa claro na
 * resposta que é preview e jamais bate na API. Uso: ordem bump do Taskmedia.
 */
export function previewMetaLaunchPayload(clientId, options = {}) {
    const result = buildMetaLaunchPayload(clientId, options);
    return {
        preview: true,
        clientId,
        ...result
    };
}

export default {
    parseDailyBudgetToCents,
    mapObjectiveToMeta,
    buildTargetingFromFiltroOuro,
    buildCreativeSpec,
    buildMetaLaunchPayload,
    previewMetaLaunchPayload
};
