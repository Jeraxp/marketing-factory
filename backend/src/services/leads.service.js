import fs from 'fs';
import path from 'path';
import { isSuperAdmin } from './auth.service.js';

const LEADS_DIR = path.join(process.cwd(), 'data', 'leads');
const LEADS_FILE = path.join(LEADS_DIR, 'leads.json');

function ensureStore() {
  if (!fs.existsSync(LEADS_DIR)) {
    fs.mkdirSync(LEADS_DIR, { recursive: true });
  }
  if (!fs.existsSync(LEADS_FILE)) {
    fs.writeFileSync(LEADS_FILE, JSON.stringify({ leads: [] }, null, 2));
  }
}

function loadStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(LEADS_FILE, 'utf-8');
    const data = JSON.parse(raw || '{}');
    return { leads: Array.isArray(data.leads) ? data.leads : [] };
  } catch (error) {
    return { leads: [] };
  }
}

function saveStore(store) {
  ensureStore();
  fs.writeFileSync(LEADS_FILE, JSON.stringify({
    leads: Array.isArray(store?.leads) ? store.leads : []
  }, null, 2));
}

function generateId(prefix = 'lead') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function sortByNewest(a, b) {
  const at = new Date(a?.updatedAt || a?.openedAt || 0).getTime();
  const bt = new Date(b?.updatedAt || b?.openedAt || 0).getTime();
  return bt - at;
}

function isInternalLeadAdmin(user) {
  const role = String(user?.role || '').toLowerCase();
  return isSuperAdmin(user) || role === 'colaborador';
}

function isLeadsOperator(user) {
  const role = String(user?.role || '').toLowerCase();
  return isInternalLeadAdmin(user) || role === 'taskdunner';
}

function normalizeCompanyName(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizeOwnerScope(owner = {}) {
  return {
    ownerUserId: owner?.ownerUserId ? String(owner.ownerUserId) : null,
    ownerCompanyName: owner?.ownerCompanyName ? String(owner.ownerCompanyName).trim() : null
  };
}

function resolveOwnerFromRequester(requester) {
  return normalizeOwnerScope({
    ownerUserId: requester?.id || null,
    ownerCompanyName: requester?.company_name || null
  });
}

function applyOwnerToLead(lead, owner = {}) {
  const scope = normalizeOwnerScope(owner);
  if (!lead || typeof lead !== 'object') return lead;
  if (scope.ownerUserId) lead.ownerUserId = scope.ownerUserId;
  if (scope.ownerCompanyName) lead.ownerCompanyName = scope.ownerCompanyName;
  return lead;
}

function isSameOwnerScope(lead, owner = {}) {
  const scope = normalizeOwnerScope(owner);

  if (!scope.ownerUserId && !scope.ownerCompanyName) return true;

  const leadOwnerUserId = lead?.ownerUserId ? String(lead.ownerUserId) : null;
  const leadOwnerCompany = normalizeCompanyName(lead?.ownerCompanyName);

  if (scope.ownerUserId && leadOwnerUserId && leadOwnerUserId === scope.ownerUserId) return true;
  if (scope.ownerCompanyName && leadOwnerCompany && leadOwnerCompany === normalizeCompanyName(scope.ownerCompanyName)) return true;

  return false;
}

function canRequesterAccessLead(requester, lead) {
  if (isInternalLeadAdmin(requester)) return true;
  const role = String(requester?.role || '').toLowerCase();
  if (role !== 'taskdunner') return false;

  const requesterScope = resolveOwnerFromRequester(requester);
  return isSameOwnerScope(lead, requesterScope);
}

function findLeadIndexByIdentity(store, { whatsapp, sessionId, ownerScope }) {
  const leads = Array.isArray(store?.leads) ? store.leads : [];
  const normalizedWhats = String(whatsapp || '');
  const normalizedSession = String(sessionId || '');

  return leads.findIndex((lead) => {
    if (ownerScope && !isSameOwnerScope(lead, ownerScope)) return false;

    const sameWhatsapp = normalizedWhats && String(lead?.whatsapp || '') === normalizedWhats;
    const sameSession = normalizedSession && String(lead?.sessionId || '') === normalizedSession;
    return Boolean(sameWhatsapp || sameSession);
  });
}

function normalizeWhatsapp(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length < 10) return null;

  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return `+${digits}`;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }
  if (digits.length === 12 || digits.length === 13) {
    return `+${digits}`;
  }

  return null;
}

function extractWhatsapp(text) {
  const input = String(text || '');
  const candidates = input.match(/(\+?\d[\d().\s-]{7,}\d)/g) || [];
  for (const candidate of candidates) {
    const normalized = normalizeWhatsapp(candidate);
    if (normalized) return normalized;
  }
  return null;
}

function extractEmail(text) {
  const match = String(text || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0].toLowerCase() : null;
}

function inferLeadName(userMessages = []) {
  for (const message of userMessages) {
    const content = String(message || '').trim();
    if (!content) continue;
    if (extractWhatsapp(content)) continue;
    if (extractEmail(content)) continue;
    const words = content.split(/\s+/).filter(Boolean);
    if (words.length === 1 && /^[A-Za-zÀ-ÖØ-öø-ÿ]{2,}$/.test(words[0])) return words[0];
    if (words.length <= 4 && /^[A-Za-zÀ-ÖØ-öø-ÿ\s]+$/.test(content)) return content;
  }
  return null;
}

function buildFingerprint({ sessionId, conversationId, userCount, lastUserMessage }) {
  return `${sessionId || 'na'}|${conversationId || 'na'}|${userCount || 0}|${String(lastUserMessage || '').trim()}`;
}

function normalizeLeadTag(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function buildTailaLeadMeta(context = {}) {
  const channel = String(context?.channel || '').trim() || 'website_widget';
  const channelTag = normalizeLeadTag(channel) || 'website_widget';
  const source = channelTag.includes('blog') ? 'taila_ccm_blog' : 'taila_ccm_site';

  const pageUrl =
    typeof context?.pageUrl === 'string' && context.pageUrl.trim()
      ? context.pageUrl.trim()
      : null;

  const pageTitle =
    typeof context?.pageTitle === 'string' && context.pageTitle.trim()
      ? context.pageTitle.trim()
      : null;

  const referrer =
    typeof context?.referrer === 'string' && context.referrer.trim()
      ? context.referrer.trim()
      : null;

  return {
    channel,
    channelTag,
    source,
    pageUrl,
    pageTitle,
    referrer
  };
}

function readPath(source, pathKey) {
  return String(pathKey || '')
    .split('.')
    .filter(Boolean)
    .reduce((acc, key) => {
      if (!acc || typeof acc !== 'object') return undefined;
      return acc[key];
    }, source);
}

function pickFirstText(source, pathKeys = []) {
  for (const pathKey of pathKeys) {
    const value = readPath(source, pathKey);
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return null;
}

function pickTags(payload = {}) {
  const list = readPath(payload, 'tags');
  if (!Array.isArray(list)) return [];

  const cleaned = list
    .map((tag) => String(tag || '').trim())
    .filter(Boolean);

  return Array.from(new Set(cleaned));
}

function parseTypebotLeadPayload(payload = {}) {
  const whatsappRaw = pickFirstText(payload, [
    'whatsapp',
    'phone',
    'telefone',
    'contact.whatsapp',
    'contact.phone',
    'lead.whatsapp',
    'lead.phone',
    'lead.telefone',
    'answers.whatsapp',
    'answers.telefone',
    'variables.whatsapp',
    'variables.telefone',
    'fields.whatsapp',
    'fields.telefone',
    'result.whatsapp',
    'result.telefone'
  ]);

  const emailRaw = pickFirstText(payload, [
    'email',
    'lead.email',
    'answers.email',
    'variables.email',
    'fields.email',
    'contact.email',
    'result.email'
  ]);

  const messageRaw = pickFirstText(payload, [
    'message',
    'summary',
    'notes',
    'lead.message',
    'result.message',
    'lastMessage',
    'answers.observacao',
    'answers.observacoes'
  ]);

  const sessionId = pickFirstText(payload, [
    'sessionId',
    'session_id',
    'context.sessionId',
    'meta.sessionId'
  ]);

  const conversationId = pickFirstText(payload, [
    'conversationId',
    'conversation_id',
    'chatId',
    'context.conversationId',
    'meta.conversationId'
  ]);

  const campaign = pickFirstText(payload, [
    'campaign',
    'campaignId',
    'utm_campaign',
    'meta.campaign',
    'meta.utm_campaign'
  ]);

  const variant = pickFirstText(payload, [
    'variant',
    'abVariant',
    'utm_content',
    'meta.variant',
    'meta.utm_content'
  ]);

  const name = pickFirstText(payload, [
    'name',
    'nome',
    'lead.name',
    'lead.nome',
    'answers.name',
    'answers.nome',
    'variables.name',
    'variables.nome',
    'fields.name',
    'fields.nome',
    'result.name'
  ]);

  const ownerUserId = pickFirstText(payload, [
    'ownerUserId',
    'owner.userId',
    'meta.ownerUserId',
    'meta.owner_id'
  ]);

  const ownerCompanyName = pickFirstText(payload, [
    'ownerCompanyName',
    'owner.companyName',
    'meta.ownerCompanyName',
    'meta.owner_company_name',
    'company_name'
  ]);

  const whatsapp = normalizeWhatsapp(whatsappRaw);
  const email = extractEmail(emailRaw || '') || null;
  const message = messageRaw || 'Lead capturado via Taskbot (Typebot)';
  const tags = pickTags(payload);

  return {
    whatsapp,
    email,
    message,
    name,
    sessionId: sessionId || null,
    conversationId: conversationId || null,
    campaign: campaign || null,
    variant: variant || null,
    ownerUserId: ownerUserId || null,
    ownerCompanyName: ownerCompanyName || null,
    tags
  };
}

export function listTaskLeads(requester) {
  if (!isLeadsOperator(requester)) {
    return { success: false, error: 'Acesso negado' };
  }

  const store = loadStore();
  const leads = [...store.leads].sort(sortByNewest);

  if (isInternalLeadAdmin(requester)) {
    return {
      success: true,
      leads
    };
  }

  return {
    success: true,
    leads: leads.filter((lead) => canRequesterAccessLead(requester, lead))
  };
}

export function updateTaskLeadStatus({ requester, leadId, status }) {
  if (!isLeadsOperator(requester)) {
    return { success: false, error: 'Acesso negado' };
  }

  const allowed = ['new', 'in_progress', 'registered', 'lost'];
  if (!allowed.includes(String(status || ''))) {
    return { success: false, error: 'Status inválido' };
  }

  const store = loadStore();
  const idx = store.leads.findIndex((lead) => lead.id === leadId);
  if (idx < 0) return { success: false, error: 'Lead não encontrado' };

  const lead = store.leads[idx];
  if (!canRequesterAccessLead(requester, lead)) {
    return { success: false, error: 'Acesso negado' };
  }

  lead.status = status;
  lead.updatedAt = new Date().toISOString();
  store.leads[idx] = lead;
  saveStore(store);

  return { success: true, lead };
}

export function addTaskLeadInteraction({ requester, leadId, message }) {
  if (!isLeadsOperator(requester)) {
    return { success: false, error: 'Acesso negado' };
  }

  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    return { success: false, error: 'Mensagem é obrigatória' };
  }

  const store = loadStore();
  const idx = store.leads.findIndex((lead) => lead.id === leadId);
  if (idx < 0) return { success: false, error: 'Lead não encontrado' };

  const lead = store.leads[idx];
  if (!canRequesterAccessLead(requester, lead)) {
    return { success: false, error: 'Acesso negado' };
  }

  lead.interactions = Array.isArray(lead.interactions) ? lead.interactions : [];
  lead.interactions.push({
    id: generateId('int'),
    authorType: 'operator',
    authorId: requester.id,
    authorName: requester.name || 'Taskdun',
    message: cleanMessage,
    createdAt: new Date().toISOString()
  });

  if (lead.status === 'new') lead.status = 'in_progress';
  lead.updatedAt = new Date().toISOString();

  store.leads[idx] = lead;
  saveStore(store);

  return { success: true, lead };
}

export async function ingestLeadFromTailaChat({ sessionId, conversationId, messages, context = {} }) {
  const allMessages = Array.isArray(messages) ? messages : [];
  const userMessages = allMessages
    .filter((m) => String(m?.role || '').toLowerCase() === 'user')
    .map((m) => String(m?.content || '').trim())
    .filter(Boolean);

  if (userMessages.length === 0) return { success: true, captured: false };

  const reversed = [...userMessages].reverse();
  const whatsapp = reversed.map(extractWhatsapp).find(Boolean);
  if (!whatsapp) return { success: true, captured: false };

  const email = reversed.map(extractEmail).find(Boolean) || null;
  const name = inferLeadName(userMessages);
  const now = new Date().toISOString();
  const lastUserMessage = userMessages[userMessages.length - 1];
  const leadMeta = buildTailaLeadMeta(context);
  const fingerprint = buildFingerprint({
    sessionId,
    conversationId,
    userCount: userMessages.length,
    lastUserMessage
  });

  const store = loadStore();
  const idx = store.leads.findIndex((lead) =>
    String(lead?.whatsapp || '') === String(whatsapp || '') ||
    (!!sessionId && String(lead?.sessionId || '') === String(sessionId || ''))
  );

  if (idx >= 0) {
    const lead = store.leads[idx];
    lead.whatsapp = lead.whatsapp || whatsapp;
    lead.email = lead.email || email;
    if (name && (!lead.name || lead.name === 'Lead sem nome')) lead.name = name;
    lead.sessionId = lead.sessionId || sessionId || null;
    lead.conversationId = conversationId || lead.conversationId || null;
    lead.source = lead.source || leadMeta.source;
    lead.channel = leadMeta.channel || lead.channel || null;
    lead.lastPageUrl = leadMeta.pageUrl || lead.lastPageUrl || null;
    lead.lastPageTitle = leadMeta.pageTitle || lead.lastPageTitle || null;
    lead.lastReferrer = leadMeta.referrer || lead.lastReferrer || null;
    lead.tags = Array.isArray(lead.tags) ? lead.tags : [];
    if (!lead.tags.includes('whatsapp_captured')) lead.tags.push('whatsapp_captured');
    const channelTag = `channel_${leadMeta.channelTag}`;
    if (!lead.tags.includes(channelTag)) lead.tags.push(channelTag);
    lead.interactions = Array.isArray(lead.interactions) ? lead.interactions : [];

    if (lead.lastFingerprint !== fingerprint) {
      lead.interactions.push({
        id: generateId('int'),
        authorType: 'lead',
        authorId: null,
        authorName: lead.name || 'Lead',
        message: lastUserMessage,
        createdAt: now
      });
      lead.lastFingerprint = fingerprint;
    }

    lead.updatedAt = now;
    store.leads[idx] = lead;
    saveStore(store);
    return { success: true, captured: true, lead };
  }

  const lead = {
    id: generateId('lead'),
    source: leadMeta.source,
    status: 'new',
    name: name || 'Lead sem nome',
    whatsapp,
    email,
    channel: leadMeta.channel,
    sessionId: sessionId || null,
    conversationId: conversationId || null,
    lastPageUrl: leadMeta.pageUrl,
    lastPageTitle: leadMeta.pageTitle,
    lastReferrer: leadMeta.referrer,
    openedAt: now,
    updatedAt: now,
    tags: ['whatsapp_captured', `channel_${leadMeta.channelTag}`],
    interactions: [
      {
        id: generateId('int'),
        authorType: 'lead',
        authorId: null,
        authorName: name || 'Lead',
        message: lastUserMessage,
        createdAt: now
      }
    ],
    lastFingerprint: fingerprint
  };

  store.leads.unshift(lead);
  saveStore(store);
  return { success: true, captured: true, lead };
}

export async function ingestLeadFromTypebotWebhook(payload = {}, owner = {}) {
  const {
    whatsapp,
    email,
    name,
    message,
    sessionId,
    conversationId,
    campaign,
    variant,
    ownerUserId: ownerUserIdFromPayload,
    ownerCompanyName: ownerCompanyFromPayload,
    tags
  } = parseTypebotLeadPayload(payload);

  if (!whatsapp) {
    return { success: false, captured: false, error: 'WhatsApp é obrigatório' };
  }

  const ownerScope = normalizeOwnerScope({
    ownerUserId: owner?.ownerUserId || ownerUserIdFromPayload || null,
    ownerCompanyName: owner?.ownerCompanyName || ownerCompanyFromPayload || null
  });

  const now = new Date().toISOString();
  const fingerprint = buildFingerprint({
    sessionId,
    conversationId,
    userCount: 1,
    lastUserMessage: `${message}|${campaign || ''}|${variant || ''}`
  });

  const store = loadStore();
  const idx = findLeadIndexByIdentity(store, {
    whatsapp,
    sessionId,
    ownerScope
  });

  const mergedTags = Array.from(new Set([
    'typebot_webhook',
    'whatsapp_captured',
    ...(Array.isArray(tags) ? tags : [])
  ]));

  if (idx >= 0) {
    const lead = store.leads[idx];
    lead.source = 'taskbot_typebot';
    lead.whatsapp = lead.whatsapp || whatsapp;
    lead.email = lead.email || email;
    if (name && (!lead.name || lead.name === 'Lead sem nome')) lead.name = name;
    if (campaign) lead.campaign = campaign;
    if (variant) lead.variant = variant;
    lead.sessionId = lead.sessionId || sessionId || null;
    lead.conversationId = conversationId || lead.conversationId || null;
    applyOwnerToLead(lead, ownerScope);
    lead.tags = Array.from(new Set([...(lead.tags || []), ...mergedTags]));
    lead.interactions = Array.isArray(lead.interactions) ? lead.interactions : [];

    if (lead.lastFingerprint !== fingerprint) {
      lead.interactions.push({
        id: generateId('int'),
        authorType: 'lead',
        authorId: null,
        authorName: lead.name || 'Lead',
        message,
        createdAt: now
      });
      lead.lastFingerprint = fingerprint;
    }

    lead.updatedAt = now;
    store.leads[idx] = lead;
    saveStore(store);
    return { success: true, captured: true, lead };
  }

  const lead = {
    id: generateId('lead'),
    source: 'taskbot_typebot',
    status: 'new',
    name: name || 'Lead sem nome',
    whatsapp,
    email,
    campaign,
    variant,
    sessionId: sessionId || null,
    conversationId: conversationId || null,
    openedAt: now,
    updatedAt: now,
    tags: mergedTags,
    interactions: [
      {
        id: generateId('int'),
        authorType: 'lead',
        authorId: null,
        authorName: name || 'Lead',
        message,
        createdAt: now
      }
    ],
    lastFingerprint: fingerprint
  };
  applyOwnerToLead(lead, ownerScope);

  store.leads.unshift(lead);
  saveStore(store);
  return { success: true, captured: true, lead };
}
