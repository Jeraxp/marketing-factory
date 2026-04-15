import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { findUserById, updateUserById } from './auth.service.js';

/**
 * Billing Service — Task Coins (MVP)
 *
 * Modelo de monetização Taskdun:
 * - Task Coin = moeda interna, cotação base R$ 5,00
 * - Packs (avulso, pagamento único) com desconto progressivo
 * - Planos SaaS (6/12 meses no cartão) com desconto agressivo
 * - 1 P.E.N.S.E. = 100 Task Coins
 * - Dedução ANTES da execução (sem saldo = sem Simbiose)
 *
 * Provider: Asaas (Payment Links)
 * Persistência MVP: JSON no filesystem (data/billing/)
 *
 * Reescrito por Taila ASI 2.0 — 2026-02-08
 */

// ============================================================
// DIRETÓRIO DE PERSISTÊNCIA
// ============================================================

const BILLING_DIR = path.join(process.cwd(), 'data', 'billing');
if (!fs.existsSync(BILLING_DIR)) {
  fs.mkdirSync(BILLING_DIR, { recursive: true });
}

// ============================================================
// CATÁLOGO — TASK COINS
// ============================================================

/** Cotação base da Task Coin */
export const TASKCOIN_BASE_PRICE_BRL = 5.00;

function readPositiveIntEnv(name, fallback) {
  const raw = Number(process.env[name]);
  if (!Number.isFinite(raw) || raw <= 0) return fallback;
  return Math.floor(raw);
}

/** Custo-base de 1 P.E.N.S.E. em Task Coins */
export const PENSE_COST_TC = readPositiveIntEnv('PENSE_COST_TC', 100);
/**
 * Custo da execução completa da orquestração (bloco estratégico + LP).
 * Mantém fallback para P.E.N.S.E. para não quebrar cenários já em produção.
 */
export const ORCHESTRATION_COST_TC = readPositiveIntEnv('ORCHESTRATION_COST_TC', PENSE_COST_TC);

/**
 * Compra avulsa (sem pack):
 * - Mínimo: 10 TC (R$ 50,00)
 * - Entre 10 e 99 TC: preço cheio R$ 5,00/TC, sem desconto
 * - A partir de 100 TC: usar Packs (desconto progressivo)
 */
const TASKCOIN_MIN_PURCHASE = 10;
const TASKCOIN_MAX_AVULSO = 99;

/**
 * Packs (pagamento único) — começam em 100 TC, onde o usuário
 * já consegue produzir seu primeiro P.E.N.S.E.
 * Alinhado ao CSV "Task Coins, Planos de Aquisição e Modelo SaaS"
 */
const TASKCOIN_PACKS = [
  { packId: 'PACK_100', coins: 100, priceBrl: 397.00,  displayName: 'Pack 100 coins' },
  { packId: 'PACK_300', coins: 300, priceBrl: 997.00,  displayName: 'Pack 300 coins' },
  { packId: 'PACK_500', coins: 500, priceBrl: 1597.00, displayName: 'Pack 500 coins' },
  { packId: 'PACK_700', coins: 700, priceBrl: 1997.00, displayName: 'Pack 700 coins' }
].map(p => ({
  ...p,
  unitPriceBrl: Number((p.priceBrl / p.coins).toFixed(2)),
  discountPct: Number(((1 - (p.priceBrl / p.coins) / TASKCOIN_BASE_PRICE_BRL) * 100).toFixed(1)),
  pensesIncluded: Math.floor(p.coins / PENSE_COST_TC)
}));

/**
 * Planos SaaS (6/12 meses no cartão) — cobrança única do total,
 * créditos entregues upfront no MVP.
 */
const TASKCOIN_SUBSCRIPTIONS = [
  // 6 meses
  { subscriptionId: 'STANDARD_6M',  planName: 'Standard',  months: 6,  coinsPerMonth: 200, monthlyPriceBrl: 397.00 },
  { subscriptionId: 'PRO_6M',       planName: 'Pro',       months: 6,  coinsPerMonth: 400, monthlyPriceBrl: 697.00 },
  { subscriptionId: 'TASKDUNNER_6M', planName: 'Taskdunner', months: 6, coinsPerMonth: 700, monthlyPriceBrl: 997.00 },
  // 12 meses
  { subscriptionId: 'STANDARD_12M',  planName: 'Standard',  months: 12, coinsPerMonth: 200, monthlyPriceBrl: 297.00 },
  { subscriptionId: 'PRO_12M',       planName: 'Pro',       months: 12, coinsPerMonth: 400, monthlyPriceBrl: 597.00 },
  { subscriptionId: 'TASKDUNNER_12M', planName: 'Taskdunner', months: 12, coinsPerMonth: 700, monthlyPriceBrl: 897.00 }
].map(p => ({
  ...p,
  totalCoins: p.months * p.coinsPerMonth,
  totalPriceBrl: Number((p.months * p.monthlyPriceBrl).toFixed(2)),
  unitPriceBrl: Number((p.monthlyPriceBrl / p.coinsPerMonth).toFixed(2)),
  discountPct: Number(((1 - (p.monthlyPriceBrl / p.coinsPerMonth) / TASKCOIN_BASE_PRICE_BRL) * 100).toFixed(1)),
  pensesIncluded: Math.floor((p.months * p.coinsPerMonth) / PENSE_COST_TC),
  displayName: `${p.planName} ${p.months}M`
}));

/** Add-on Task Talk (mantido por compatibilidade) */
const TASKTALK_ADDON = {
  addonId: 'TASKTALK',
  priceCents: Number(process.env.TASKTALK_ADDON_PRICE_CENTS || 9900),
  billingCycle: 'monthly'
};

/** Ativação automática do Task Talk após confirmação do pagamento. */
const TASKTALK_AUTO_ACTIVATE_ON_PAYMENT = String(
  process.env.TASKTALK_AUTO_ACTIVATE_ON_PAYMENT || 'true'
).toLowerCase() !== 'false';

/** Plano legado FREE (mantido por compatibilidade) */
const PLANS = [
  {
    planId: 'FREE',
    priceCents: 0,
    billingCycle: 'monthly',
    entitlements: { clientsLimit: 3, runsMonthlyLimit: 10, taskCoinsMonthly: 0 }
  }
];

// ============================================================
// HELPERS — LOOKUP
// ============================================================

function getTaskCoinPack(packId) {
  const id = String(packId || '').toUpperCase();
  const pack = TASKCOIN_PACKS.find(p => p.packId === id);
  if (!pack) throw new Error(`Pack inválido: ${packId}. Packs disponíveis: ${TASKCOIN_PACKS.map(p => p.packId).join(', ')}`);
  return pack;
}

function getTaskCoinSubscription(subscriptionId) {
  const id = String(subscriptionId || '').toUpperCase();
  const plan = TASKCOIN_SUBSCRIPTIONS.find(p => p.subscriptionId === id);
  if (!plan) throw new Error(`Plano Task Coin inválido: ${subscriptionId}. Planos: ${TASKCOIN_SUBSCRIPTIONS.map(p => p.subscriptionId).join(', ')}`);
  return plan;
}

function getPlan(planId) {
  const plan = PLANS.find(p => p.planId === planId);
  if (!plan) throw new Error(`Plano inválido: ${planId}`);
  return plan;
}

// ============================================================
// PERSISTÊNCIA (JSON filesystem — MVP)
// ============================================================

function billingPathForUser(userId) {
  return path.join(BILLING_DIR, `billing_${userId}.json`);
}

function paymentLinkIndexPath() {
  return path.join(BILLING_DIR, 'paymentlink_index.json');
}

function loadPaymentLinkIndex() {
  const p = paymentLinkIndexPath();
  if (!fs.existsSync(p)) return { paymentLinks: {} };
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function savePaymentLinkIndex(index) {
  const p = paymentLinkIndexPath();
  fs.writeFileSync(p, JSON.stringify({ ...(index || {}), updated_at: new Date().toISOString() }, null, 2));
  return index;
}

function loadBilling(userId) {
  const p = billingPathForUser(userId);
  if (!fs.existsSync(p)) {
    return {
      userId,
      provider: process.env.PAYMENTS_PROVIDER || 'asaas',
      customer: null,
      subscription: null,
      credits: { taskCoinsBalance: 0 },
      transactions: [],
      webhookEvents: []
    };
  }
  return JSON.parse(fs.readFileSync(p, 'utf-8'));
}

function saveBilling(userId, data) {
  const p = billingPathForUser(userId);
  fs.writeFileSync(p, JSON.stringify({ ...data, updated_at: new Date().toISOString() }, null, 2));
  return data;
}

// ============================================================
// ASAAS — API CLIENT
// ============================================================

function asaasBaseUrl() {
  const explicit = process.env.ASAAS_API_BASE_URL;
  if (explicit) return String(explicit).replace(/\/+$/, '');
  const env = String(process.env.ASAAS_ENV || 'sandbox').toLowerCase();
  return env === 'production'
    ? 'https://api.asaas.com/v3'
    : 'https://api-sandbox.asaas.com/v3';
}

async function asaasRequest(endpointPath, { method = 'GET', body } = {}) {
  let apiKey = String(process.env.ASAAS_API_KEY || '').trim();
  // Docker Compose env interpolation can strip a leading "$" from Asaas keys.
  // Normalize here so the integration keeps working even if env parsing changes.
  if (apiKey && !apiKey.startsWith('$') && /^aact_/.test(apiKey)) {
    apiKey = `$${apiKey}`;
  }
  if (!apiKey) throw new Error('ASAAS_API_KEY não configurada');

  const url = `${asaasBaseUrl()}${endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`}`;
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'access_token': apiKey
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }

  if (!res.ok) {
    throw new Error(`Asaas API error (${res.status}): ${data?.errors?.[0]?.description || data?.message || text}`);
  }
  return data;
}

// ============================================================
// TASK COINS — SALDO, DEDUÇÃO, ADIÇÃO
// ============================================================

/**
 * Retorna o saldo atual de Task Coins do usuário.
 */
export function getTaskCoinsBalance(userId) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');
  return Number(user.task_coins || 0);
}

/**
 * Verifica se o usuário tem saldo suficiente para executar uma operação.
 * @param {string} userId
 * @param {number} requiredCoins - quantidade necessária (default: PENSE_COST_TC)
 * @returns {{ sufficient: boolean, balance: number, required: number, deficit: number }}
 */
export function checkSufficientBalance(userId, requiredCoins = PENSE_COST_TC) {
  const balance = getTaskCoinsBalance(userId);
  const required = Number(requiredCoins);
  return {
    sufficient: balance >= required,
    balance,
    required,
    deficit: Math.max(0, required - balance)
  };
}

/**
 * Deduz Task Coins do saldo do usuário ANTES da execução.
 * Falha se saldo insuficiente.
 * Registra a transação no billing do usuário.
 *
 * @param {string} userId
 * @param {number} amount - coins a deduzir (default: PENSE_COST_TC)
 * @param {string} reason - motivo da dedução
 * @returns {{ success: boolean, newBalance: number, deducted: number, transactionId: string }}
 */
export function deductTaskCoins(userId, amount = PENSE_COST_TC, reason = 'pense_execution') {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const current = Number(user.task_coins || 0);
  const deduct = Number(amount);

  if (!Number.isFinite(deduct) || deduct <= 0) throw new Error('Valor de dedução inválido');
  if (current < deduct) {
    throw new Error(
      `Saldo insuficiente. Saldo atual: ${current} TC. Necessário: ${deduct} TC. ` +
      `Adquira mais Task Coins para continuar.`
    );
  }

  const newBalance = current - deduct;
  const transactionId = crypto.randomUUID();

  // Atualiza user
  updateUserById(userId, { task_coins: newBalance });

  // Registra transação no billing
  const billing = loadBilling(userId);
  billing.credits = billing.credits || { taskCoinsBalance: 0 };
  billing.credits.taskCoinsBalance = newBalance;
  billing.transactions = billing.transactions || [];
  billing.transactions.push({
    id: transactionId,
    type: 'deduction',
    amount: -deduct,
    reason,
    balanceBefore: current,
    balanceAfter: newBalance,
    timestamp: new Date().toISOString()
  });
  saveBilling(userId, billing);

  console.log(`[Billing] Dedução: ${deduct} TC de user ${userId}. Saldo: ${current} → ${newBalance}. Razão: ${reason}`);

  return {
    success: true,
    newBalance,
    deducted: deduct,
    transactionId
  };
}

/**
 * Adiciona Task Coins ao saldo do usuário (após pagamento confirmado).
 */
function addTaskCoinsToUser(userId, coinsToAdd, reason = 'purchase') {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const current = Number(user.task_coins || 0);
  const add = Number(coinsToAdd || 0);
  if (!Number.isFinite(add) || add <= 0) throw new Error('Créditos inválidos');

  const newBalance = current + add;
  const transactionId = crypto.randomUUID();

  updateUserById(userId, { task_coins: newBalance });

  // Registra transação
  const billing = loadBilling(userId);
  billing.credits = billing.credits || { taskCoinsBalance: 0 };
  billing.credits.taskCoinsBalance = newBalance;
  billing.transactions = billing.transactions || [];
  billing.transactions.push({
    id: transactionId,
    type: 'credit',
    amount: add,
    reason,
    balanceBefore: current,
    balanceAfter: newBalance,
    timestamp: new Date().toISOString()
  });
  saveBilling(userId, billing);

  console.log(`[Billing] Crédito: +${add} TC para user ${userId}. Saldo: ${current} → ${newBalance}. Razão: ${reason}`);

  return { task_coins: newBalance, transactionId };
}

/**
 * Retorna extrato de Task Coins (créditos/débitos) do usuário.
 */
export function listTaskCoinTransactions(userId, limit = 100) {
  const billing = loadBilling(userId);
  const txs = Array.isArray(billing.transactions) ? [...billing.transactions] : [];
  txs.sort((a, b) => {
    const da = Date.parse(a?.timestamp || a?.created_at || '') || 0;
    const db = Date.parse(b?.timestamp || b?.created_at || '') || 0;
    return db - da;
  });
  return txs.slice(0, Math.max(1, Number(limit) || 100));
}

/**
 * Ajuste manual de Task Coins por N1 (Super Admin).
 * amount > 0 => crédito manual
 * amount < 0 => débito manual
 */
export function adminAdjustTaskCoins(userId, amount, reason = 'admin_manual_adjustment') {
  const parsed = Number(amount);
  if (!Number.isFinite(parsed) || parsed === 0) {
    throw new Error('amount inválido (use valor positivo para crédito ou negativo para débito)');
  }

  if (parsed > 0) {
    const result = addTaskCoinsToUser(userId, parsed, reason);
    return { success: true, operation: 'credit', amount: parsed, ...result };
  }

  const result = deductTaskCoins(userId, Math.abs(parsed), reason);
  return { success: true, operation: 'debit', amount: parsed, ...result };
}

function applyPlanToUser(userId, planId) {
  const plan = getPlan(String(planId || '').toUpperCase());
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');
  updateUserById(userId, {
    plan: plan.planId,
    clients_limit: plan.entitlements.clientsLimit
  });
  return { plan: plan.planId, clients_limit: plan.entitlements.clientsLimit };
}

// ============================================================
// LISTAGEM (API pública para frontend)
// ============================================================

export function listPlans() {
  return {
    plans: PLANS,
    taskCoins: {
      basePriceBrl: TASKCOIN_BASE_PRICE_BRL,
      penseCostTC: PENSE_COST_TC,
      orchestrationCostTC: ORCHESTRATION_COST_TC,
      avulso: {
        minPurchase: TASKCOIN_MIN_PURCHASE,
        maxAvulso: TASKCOIN_MAX_AVULSO,
        unitPriceBrl: TASKCOIN_BASE_PRICE_BRL,
        description: `Compra livre de ${TASKCOIN_MIN_PURCHASE} a ${TASKCOIN_MAX_AVULSO} TC a R$ ${TASKCOIN_BASE_PRICE_BRL.toFixed(2)}/TC`
      },
      packs: TASKCOIN_PACKS,
      subscriptions: TASKCOIN_SUBSCRIPTIONS
    }
  };
}

// ============================================================
// SNAPSHOT (billing + saldo do usuário)
// ============================================================

export function getBillingSnapshotForUser(userId) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const billing = loadBilling(userId);
  const planId = (user.plan || 'FREE').toUpperCase();
  const plan = getPlan(planId === 'FREE' ? 'FREE' : planId);
  const taskCoinsBalance = Number(user.task_coins || 0);

  return {
    plan: plan.planId,
    entitlements: {
      clientsLimit: user.clients_limit ?? plan.entitlements.clientsLimit,
      runsMonthlyLimit: plan.entitlements.runsMonthlyLimit,
      taskCoinsBalance,
      pensesAvailable: Math.floor(taskCoinsBalance / PENSE_COST_TC),
      orchestrationsAvailable: Math.floor(taskCoinsBalance / ORCHESTRATION_COST_TC)
    },
    billing
  };
}

// ============================================================
// CUPONS DE DESCONTO (Jera's Method)
// ============================================================

const COUPONS_FILE = path.join(BILLING_DIR, 'coupons.json');

/** Cupons padrão de bootstrap */
const DEFAULT_COUPON_DEFINITIONS = {
  JERA50: {
    code: 'JERA50',
    discountPct: 50,
    maxUses: null,         // sem limite global
    firstPurchaseOnly: true,
    expiresAfterHours: 24, // após o lead se qualificar, 24h para usar
    description: 'Jera\'s Method — 50% na primeira compra de Task Coins',
    active: true
  },
  TASKDUN30: {
    code: 'TASKDUN30',
    discountPct: 30,
    maxUses: 100,
    firstPurchaseOnly: false,
    expiresAfterHours: 72,
    description: 'Desconto de lançamento — 30% off',
    active: true
  }
};

function normalizeCouponCode(code) {
  return String(code || '').toUpperCase().trim();
}

function validateCouponFields(def) {
  if (!Number.isFinite(def.discountPct) || def.discountPct <= 0 || def.discountPct > 100) {
    throw new Error('discountPct deve estar entre 1 e 100');
  }
  if (def.maxUses !== null && (!Number.isInteger(def.maxUses) || def.maxUses < 1)) {
    throw new Error('maxUses deve ser nulo ou inteiro >= 1');
  }
  if (def.expiresAfterHours !== null && (!Number.isInteger(def.expiresAfterHours) || def.expiresAfterHours < 1)) {
    throw new Error('expiresAfterHours deve ser nulo ou inteiro >= 1');
  }
}

function normalizeCouponDefinition(code, raw = {}, fallback = {}) {
  const normalizedCode = normalizeCouponCode(code);
  const discountPct = Number(raw.discountPct ?? fallback.discountPct ?? 0);

  const maxUsesRaw = raw.maxUses ?? fallback.maxUses ?? null;
  const maxUses = maxUsesRaw === null || maxUsesRaw === '' ? null : Number(maxUsesRaw);

  const expiresRaw = raw.expiresAfterHours ?? fallback.expiresAfterHours ?? null;
  const expiresAfterHours = expiresRaw === null || expiresRaw === '' ? null : Number(expiresRaw);

  const normalized = {
    code: normalizedCode,
    discountPct,
    maxUses,
    firstPurchaseOnly: Boolean(raw.firstPurchaseOnly ?? fallback.firstPurchaseOnly ?? false),
    expiresAfterHours,
    description: String(raw.description ?? fallback.description ?? `Cupom ${normalizedCode}`).trim() || `Cupom ${normalizedCode}`,
    active: Boolean(raw.active ?? fallback.active ?? true),
    createdAt: raw.createdAt || fallback.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || fallback.updatedAt || new Date().toISOString()
  };

  validateCouponFields(normalized);
  return normalized;
}

function loadCouponsStore() {
  const defaults = Object.fromEntries(
    Object.entries(DEFAULT_COUPON_DEFINITIONS).map(([code, def]) => [normalizeCouponCode(code), normalizeCouponDefinition(code, def, def)])
  );

  if (!fs.existsSync(COUPONS_FILE)) {
    return { definitions: defaults, usage: {} };
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(COUPONS_FILE, 'utf-8'));
    const rawDefinitions = parsed?.definitions && typeof parsed.definitions === 'object'
      ? parsed.definitions
      : {};

    const mergedDefinitions = { ...defaults, ...rawDefinitions };
    const normalizedDefinitions = {};

    for (const [code, def] of Object.entries(mergedDefinitions)) {
      try {
        normalizedDefinitions[normalizeCouponCode(code)] = normalizeCouponDefinition(code, def, defaults[normalizeCouponCode(code)] || {});
      } catch (error) {
        console.warn(`[Billing] Cupom ignorado por configuração inválida: ${code} (${error.message})`);
      }
    }

    return {
      definitions: normalizedDefinitions,
      usage: parsed?.usage && typeof parsed.usage === 'object' ? parsed.usage : {}
    };
  } catch (error) {
    console.warn('[Billing] Falha ao ler coupons.json, usando defaults:', error.message);
    return { definitions: defaults, usage: {} };
  }
}

function saveCouponsStore(store) {
  fs.writeFileSync(
    COUPONS_FILE,
    JSON.stringify(
      {
        definitions: store?.definitions || {},
        usage: store?.usage || {},
        updated_at: new Date().toISOString()
      },
      null,
      2
    )
  );
}

export function listCouponDefinitions() {
  const store = loadCouponsStore();
  return Object.values(store.definitions)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((coupon) => ({
      ...coupon,
      usageCount: Object.keys(store.usage?.[coupon.code] || {}).length
    }));
}

export function upsertCouponDefinition(input = {}) {
  const code = normalizeCouponCode(input.code);
  if (!code) throw new Error('Código do cupom é obrigatório');

  const store = loadCouponsStore();
  const current = store.definitions?.[code] || null;
  const next = normalizeCouponDefinition(code, {
    ...input,
    code,
    updatedAt: new Date().toISOString(),
    createdAt: current?.createdAt || new Date().toISOString()
  }, current || {});

  store.definitions = store.definitions || {};
  store.definitions[code] = next;
  saveCouponsStore(store);
  return next;
}

export function setCouponDefinitionStatus(code, active) {
  const couponCode = normalizeCouponCode(code);
  if (!couponCode) throw new Error('Código do cupom é obrigatório');
  if (typeof active !== 'boolean') throw new Error('active deve ser booleano');

  const store = loadCouponsStore();
  const current = store.definitions?.[couponCode];
  if (!current) throw new Error('Cupom não encontrado');

  const next = {
    ...current,
    active,
    updatedAt: new Date().toISOString()
  };
  validateCouponFields(next);

  store.definitions[couponCode] = next;
  saveCouponsStore(store);
  return next;
}

/**
 * Valida um cupom para um userId.
 * Retorna { valid, discountPct, reason }
 */
export function validateCoupon(userId, code) {
  const couponKey = normalizeCouponCode(code);
  const store = loadCouponsStore();
  const def = store.definitions?.[couponKey];

  if (!def) {
    return { valid: false, discountPct: 0, code: couponKey, reason: 'Cupom não encontrado' };
  }
  if (!def.active) {
    return { valid: false, discountPct: 0, code: couponKey, reason: 'Cupom inativo' };
  }

  // Verificar uso global (maxUses)
  const usageForCode = store.usage?.[couponKey] || {};
  const globalUses = Object.keys(usageForCode).length;
  if (def.maxUses !== null && globalUses >= def.maxUses) {
    return { valid: false, discountPct: 0, code: couponKey, reason: 'Cupom esgotado' };
  }

  // Verificar se o usuário já usou
  if (usageForCode[userId]) {
    return { valid: false, discountPct: 0, code: couponKey, reason: 'Cupom já utilizado por este usuário' };
  }

  // Verificar firstPurchaseOnly: se o user já tem transações de crédito
  if (def.firstPurchaseOnly) {
    const billing = loadBilling(userId);
    const hasPurchased = (billing.transactions || []).some(
      t => t.type === 'credit' && (t.reason || '').includes('pack_') || (t.reason || '').includes('purchase')
    );
    if (hasPurchased) {
      return { valid: false, discountPct: 0, code: couponKey, reason: 'Cupom válido apenas para primeira compra' };
    }
  }

  return {
    valid: true,
    discountPct: def.discountPct,
    code: couponKey,
    description: def.description,
    expiresAfterHours: def.expiresAfterHours
  };
}

/**
 * Registra o uso de um cupom pelo userId.
 */
function markCouponUsed(userId, code) {
  const couponKey = normalizeCouponCode(code);
  const store = loadCouponsStore();
  store.usage = store.usage || {};
  store.usage[couponKey] = store.usage[couponKey] || {};
  store.usage[couponKey][userId] = {
    usedAt: new Date().toISOString()
  };
  saveCouponsStore(store);
}

/**
 * Aplica desconto de cupom a um valor, registra uso.
 * @returns {{ finalValue: number, discountAmount: number, couponApplied: string }}
 */
function applyCouponDiscount(userId, originalValue, couponCode) {
  if (!couponCode) return { finalValue: originalValue, discountAmount: 0, couponApplied: null };

  const validation = validateCoupon(userId, couponCode);
  if (!validation.valid) {
    throw new Error(`Cupom inválido: ${validation.reason}`);
  }

  const discountAmount = Number((originalValue * validation.discountPct / 100).toFixed(2));
  const finalValue = Number((originalValue - discountAmount).toFixed(2));

  // Registrar uso
  markCouponUsed(userId, couponCode);

  return {
    finalValue: Math.max(finalValue, 0),
    discountAmount,
    couponApplied: validation.code,
    discountPct: validation.discountPct
  };
}

// ============================================================
// CHECKOUT — PACKS (pagamento único via Asaas Payment Link)
// ============================================================

export async function createTaskCoinPackCheckout({ userId, packId, couponCode }) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const pack = getTaskCoinPack(packId);
  const billing = loadBilling(userId);
  const checkoutId = crypto.randomUUID();

  if (String(billing.provider || '').toLowerCase() !== 'asaas') {
    throw new Error(`Provider não suportado no MVP: ${billing.provider}`);
  }

  // Aplicar cupom se fornecido
  const couponResult = couponCode
    ? applyCouponDiscount(userId, pack.priceBrl, couponCode)
    : { finalValue: pack.priceBrl, discountAmount: 0, couponApplied: null, discountPct: 0 };

  const chargeValue = couponResult.finalValue;

  const couponLabel = couponResult.couponApplied
    ? ` (cupom ${couponResult.couponApplied}: -${couponResult.discountPct}%)`
    : '';

  const payload = {
    billingType: 'UNDEFINED',
    chargeType: 'DETACHED',
    name: `Taskdun — ${pack.displayName}${couponLabel}`,
    description: `Compra de ${pack.displayName} (${pack.coins} Task Coins)${couponLabel}. Login: ${user.email}`,
    value: Number(chargeValue.toFixed(2)),
    dueDateLimitDays: 3,
    notificationEnabled: false
  };

  const asaasLink = await asaasRequest('/paymentLinks', { method: 'POST', body: payload });
  const paymentLinkId = asaasLink?.id;
  const paymentLinkUrl = asaasLink?.url;
  if (!paymentLinkId || !paymentLinkUrl) {
    throw new Error('Asaas não retornou id/url do paymentLink');
  }

  // Registrar mapping para webhook (coins cheias, independente do desconto)
  const index = loadPaymentLinkIndex();
  index.paymentLinks = index.paymentLinks || {};
  index.paymentLinks[paymentLinkId] = {
    userId,
    kind: 'taskcoins_pack',
    packId: pack.packId,
    amount: pack.coins,
    value: chargeValue,
    originalValue: pack.priceBrl,
    couponApplied: couponResult.couponApplied,
    discountAmount: couponResult.discountAmount,
    checkoutId,
    created_at: new Date().toISOString()
  };
  savePaymentLinkIndex(index);

  billing.pendingCreditPurchase = {
    purchaseId: checkoutId,
    amount: pack.coins,
    unitPrice: pack.unitPriceBrl,
    value: chargeValue,
    originalValue: pack.priceBrl,
    couponApplied: couponResult.couponApplied,
    discountAmount: couponResult.discountAmount,
    status: 'pending',
    provider: 'asaas',
    paymentLinkId,
    paymentLinkUrl,
    created_at: new Date().toISOString(),
    note: 'taskcoins_pack'
  };
  saveBilling(userId, billing);

  console.log(`[Billing] Pack checkout: ${pack.displayName} (${pack.coins} TC) = R$ ${chargeValue.toFixed(2)}${couponLabel} - user ${userId}`);

  return {
    checkoutId,
    packId: pack.packId,
    displayName: pack.displayName,
    amount: pack.coins,
    value: chargeValue,
    originalValue: pack.priceBrl,
    discountAmount: couponResult.discountAmount,
    couponApplied: couponResult.couponApplied,
    checkoutUrl: paymentLinkUrl
  };
}

// ============================================================
// CHECKOUT — PLANOS SaaS (6/12 meses, cobrança única via Asaas)
// ============================================================

export async function createTaskCoinSubscriptionCheckout({ userId, subscriptionId }) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const plan = getTaskCoinSubscription(subscriptionId);
  const billing = loadBilling(userId);
  const checkoutId = crypto.randomUUID();

  if (String(billing.provider || '').toLowerCase() !== 'asaas') {
    throw new Error(`Provider não suportado no MVP: ${billing.provider}`);
  }

  const payload = {
    billingType: 'UNDEFINED',
    chargeType: 'DETACHED',
    name: `Taskdun — Plano ${plan.displayName}`,
    description: `Plano Task Coin ${plan.displayName} (${plan.months} meses, ${plan.coinsPerMonth} coins/mês, total ${plan.totalCoins} coins). Login: ${user.email}`,
    value: Number(plan.totalPriceBrl.toFixed(2)),
    dueDateLimitDays: 3,
    notificationEnabled: false
  };

  const asaasLink = await asaasRequest('/paymentLinks', { method: 'POST', body: payload });
  const paymentLinkId = asaasLink?.id;
  const paymentLinkUrl = asaasLink?.url;
  if (!paymentLinkId || !paymentLinkUrl) {
    throw new Error('Asaas não retornou id/url do paymentLink');
  }

  const index = loadPaymentLinkIndex();
  index.paymentLinks = index.paymentLinks || {};
  index.paymentLinks[paymentLinkId] = {
    userId,
    kind: 'taskcoins_subscription',
    subscriptionId: plan.subscriptionId,
    amount: plan.totalCoins,
    months: plan.months,
    coinsPerMonth: plan.coinsPerMonth,
    value: plan.totalPriceBrl,
    checkoutId,
    created_at: new Date().toISOString()
  };
  savePaymentLinkIndex(index);

  billing.taskCoinsPlan = {
    status: 'pending',
    subscriptionId: plan.subscriptionId,
    months: plan.months,
    coinsPerMonth: plan.coinsPerMonth,
    totalCoins: plan.totalCoins,
    checkoutId,
    provider: 'asaas',
    paymentLinkId,
    paymentLinkUrl,
    created_at: new Date().toISOString()
  };
  saveBilling(userId, billing);

  return {
    checkoutId,
    subscriptionId: plan.subscriptionId,
    displayName: plan.displayName,
    months: plan.months,
    coinsPerMonth: plan.coinsPerMonth,
    totalCoins: plan.totalCoins,
    value: plan.totalPriceBrl,
    checkoutUrl: paymentLinkUrl
  };
}

// ============================================================
// CHECKOUT — PLANO LEGADO (mantido por compatibilidade)
// ============================================================

export async function createCheckout({ userId, planId }) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const plan = getPlan(String(planId || '').toUpperCase());
  const billing = loadBilling(userId);
  const checkoutId = crypto.randomUUID();

  if (String(billing.provider || '').toLowerCase() !== 'asaas') {
    throw new Error(`Provider não suportado no MVP: ${billing.provider}`);
  }

  const payload = {
    billingType: 'UNDEFINED',
    chargeType: 'RECURRENT',
    name: `Taskdun PRO - Plano ${plan.planId}`,
    description: `Assinatura Taskdun (${plan.planId}). Login: ${user.email}`,
    value: Number((plan.priceCents / 100).toFixed(2)),
    subscriptionCycle: 'MONTHLY',
    dueDateLimitDays: 3,
    notificationEnabled: false
  };

  const asaasLink = await asaasRequest('/paymentLinks', { method: 'POST', body: payload });
  const paymentLinkId = asaasLink?.id;
  const paymentLinkUrl = asaasLink?.url;
  if (!paymentLinkId || !paymentLinkUrl) {
    throw new Error('Asaas não retornou id/url do paymentLink');
  }

  const index = loadPaymentLinkIndex();
  index.paymentLinks = index.paymentLinks || {};
  index.paymentLinks[paymentLinkId] = {
    userId,
    kind: 'plan',
    planId: plan.planId,
    checkoutId,
    created_at: new Date().toISOString()
  };
  savePaymentLinkIndex(index);

  billing.subscription = {
    status: 'pending',
    planId: plan.planId,
    checkoutId,
    provider: 'asaas',
    paymentLinkId,
    paymentLinkUrl,
    created_at: new Date().toISOString()
  };
  saveBilling(userId, billing);

  return {
    checkoutId,
    provider: billing.provider,
    plan: plan.planId,
    paymentLinkId,
    checkoutUrl: paymentLinkUrl
  };
}

// ============================================================
// CHECKOUT — TASK TALK ADD-ON
// ============================================================

export async function createTaskTalkCheckout({ userId }) {
  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const billing = loadBilling(userId);
  const checkoutId = crypto.randomUUID();

  if (String(billing.provider || '').toLowerCase() !== 'asaas') {
    throw new Error(`Provider não suportado no MVP: ${billing.provider}`);
  }

  if (!Number.isFinite(TASKTALK_ADDON.priceCents) || TASKTALK_ADDON.priceCents <= 0) {
    throw new Error('TASKTALK_ADDON_PRICE_CENTS inválido');
  }

  const payload = {
    billingType: 'UNDEFINED',
    chargeType: 'RECURRENT',
    name: 'Task Talk — Add-on Omnichannel',
    description: `Add-on Task Talk (omnichannel). Login: ${user.email}`,
    value: Number((TASKTALK_ADDON.priceCents / 100).toFixed(2)),
    subscriptionCycle: 'MONTHLY',
    dueDateLimitDays: 3,
    notificationEnabled: false
  };

  const asaasLink = await asaasRequest('/paymentLinks', { method: 'POST', body: payload });
  const paymentLinkId = asaasLink?.id;
  const paymentLinkUrl = asaasLink?.url;
  if (!paymentLinkId || !paymentLinkUrl) {
    throw new Error('Asaas não retornou id/url do paymentLink');
  }

  const index = loadPaymentLinkIndex();
  index.paymentLinks = index.paymentLinks || {};
  index.paymentLinks[paymentLinkId] = {
    userId,
    kind: 'tasktalk',
    addonId: TASKTALK_ADDON.addonId,
    checkoutId,
    created_at: new Date().toISOString()
  };
  savePaymentLinkIndex(index);

  billing.addons = billing.addons || {};
  billing.addons.tasktalk = {
    status: 'pending_payment',
    checkoutId,
    provider: 'asaas',
    paymentLinkId,
    paymentLinkUrl,
    created_at: new Date().toISOString()
  };
  saveBilling(userId, billing);

  return {
    checkoutId,
    addonId: TASKTALK_ADDON.addonId,
    checkoutUrl: paymentLinkUrl
  };
}

// ============================================================
// COMPRA AVULSA DE CRÉDITOS (legacy route, redireciona para packs)
// ============================================================

/**
 * Compra de Task Coins:
 * - Se packId fornecido → redireciona para checkout de pack
 * - Se amount entre 10-99 → compra avulsa a R$ 5,00/TC (sem desconto)
 * - Se amount >= 100 → sugere usar pack (melhor custo-benefício)
 */
export async function purchaseCredits({ userId, amount, packId }) {
  // Se packId, usa createTaskCoinPackCheckout
  if (packId !== undefined && packId !== null && String(packId).trim() !== '') {
    return createTaskCoinPackCheckout({ userId, packId });
  }

  const user = findUserById(userId);
  if (!user) throw new Error('Usuário não encontrado');

  const intAmount = Number(amount);
  if (!Number.isFinite(intAmount) || intAmount <= 0) throw new Error('amount inválido');

  if (intAmount < TASKCOIN_MIN_PURCHASE) {
    throw new Error(`Compra mínima: ${TASKCOIN_MIN_PURCHASE} Task Coins (R$ ${(TASKCOIN_MIN_PURCHASE * TASKCOIN_BASE_PRICE_BRL).toFixed(2)})`);
  }

  // Sugerir pack se >= 100 (desconto progressivo)
  const suggestedPack = intAmount >= 100
    ? TASKCOIN_PACKS.reduce((best, p) => (p.coins <= intAmount && p.coins > (best?.coins || 0)) ? p : best, null)
    : null;

  if (intAmount > TASKCOIN_MAX_AVULSO && suggestedPack) {
    // Permite a compra avulsa, mas informa que pack é mais vantajoso
    console.log(`[Billing] Compra avulsa de ${intAmount} TC. Pack sugerido: ${suggestedPack.displayName} (${suggestedPack.discountPct}% desconto)`);
  }

  const billing = loadBilling(userId);
  const purchaseId = crypto.randomUUID();

  if (String(billing.provider || '').toLowerCase() !== 'asaas') {
    throw new Error(`Provider não suportado no MVP: ${billing.provider}`);
  }

  // Avulso: sempre R$ 5,00/TC (sem desconto)
  const value = Number((intAmount * TASKCOIN_BASE_PRICE_BRL).toFixed(2));

  const payload = {
    billingType: 'UNDEFINED',
    chargeType: 'DETACHED',
    name: `Taskdun — ${intAmount} Task Coins`,
    description: `Compra avulsa (${intAmount} Task Coins, R$ ${TASKCOIN_BASE_PRICE_BRL}/TC). Login: ${user.email}`,
    value,
    dueDateLimitDays: 3,
    notificationEnabled: false
  };

  const asaasLink = await asaasRequest('/paymentLinks', { method: 'POST', body: payload });
  const paymentLinkId = asaasLink?.id;
  const paymentLinkUrl = asaasLink?.url;
  if (!paymentLinkId || !paymentLinkUrl) {
    throw new Error('Asaas não retornou id/url do paymentLink');
  }

  const index = loadPaymentLinkIndex();
  index.paymentLinks = index.paymentLinks || {};
  index.paymentLinks[paymentLinkId] = {
    userId,
    kind: 'credits',
    purchaseId,
    amount: intAmount,
    unitPrice: TASKCOIN_BASE_PRICE_BRL,
    packId: null,
    created_at: new Date().toISOString()
  };
  savePaymentLinkIndex(index);

  billing.pendingCreditPurchase = {
    purchaseId,
    amount: intAmount,
    unitPrice: TASKCOIN_BASE_PRICE_BRL,
    value,
    status: 'pending',
    provider: 'asaas',
    paymentLinkId,
    paymentLinkUrl,
    created_at: new Date().toISOString()
  };
  saveBilling(userId, billing);

  return {
    purchaseId,
    amount: intAmount,
    unitPriceBrl: TASKCOIN_BASE_PRICE_BRL,
    value,
    checkoutUrl: paymentLinkUrl,
    // Sugere pack se compra >= 100 TC
    ...(suggestedPack ? {
      suggestedPack: {
        packId: suggestedPack.packId,
        displayName: suggestedPack.displayName,
        coins: suggestedPack.coins,
        priceBrl: suggestedPack.priceBrl,
        unitPriceBrl: suggestedPack.unitPriceBrl,
        discountPct: suggestedPack.discountPct,
        savings: Number((intAmount * TASKCOIN_BASE_PRICE_BRL - suggestedPack.priceBrl).toFixed(2))
      }
    } : {})
  };
}

// ============================================================
// WEBHOOK ASAAS (reconciliação de pagamentos)
// ============================================================

export async function handleAsaasWebhook({ headers, payload }) {
  // Validar token estático
  const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;
  if (expectedToken) {
    const got = headers['asaas-access-token'] || headers['x-asaas-token'] || headers['authorization'];
    const gotToken = Array.isArray(got) ? got[0] : got;
    if (!gotToken || String(gotToken).trim() !== String(expectedToken).trim()) {
      throw new Error('Assinatura inválida (token do webhook não confere)');
    }
  }

  const eventId = payload?.id || null;
  const eventType = payload?.event || payload?.eventType || null;
  const payment = payload?.payment || null;
  const paymentLinkId = payment?.paymentLink || payment?.paymentLinkId || null;

  const payloadStr = JSON.stringify(payload || {});
  const payloadHash = crypto.createHash('sha256').update(payloadStr).digest('hex');
  const idempotencyId = String(eventId || payloadHash);

  if (!paymentLinkId) {
    return { status: 'ignored', reason: 'Webhook sem paymentLink (não é paymentLink flow)' };
  }

  const index = loadPaymentLinkIndex();
  const mapping = index?.paymentLinks?.[paymentLinkId] || null;
  if (!mapping?.userId) {
    return { status: 'ignored', reason: 'paymentLink desconhecido', paymentLinkId };
  }

  const userId = mapping.userId;
  const billing = loadBilling(userId);

  // Idempotência
  const already = (billing.webhookEvents || []).some(e => e.id === idempotencyId);
  if (already) return { status: 'ignored', reason: 'duplicate', userId, eventType };

  billing.webhookEvents = billing.webhookEvents || [];
  billing.webhookEvents.push({
    id: idempotencyId,
    receivedAt: new Date().toISOString(),
    eventType,
    paymentLinkId,
    payload
  });

  const shouldApply = ['PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED'].includes(String(eventType || '').toUpperCase());
  let applied = null;

  // Plano legado
  if (shouldApply && mapping.kind === 'plan') {
    applied = applyPlanToUser(userId, mapping.planId);
    billing.subscription = {
      ...(billing.subscription || {}),
      status: 'active',
      planId: mapping.planId,
      paymentLinkId,
      activated_at: new Date().toISOString()
    };
  }

  // Créditos avulsos
  if (shouldApply && mapping.kind === 'credits') {
    applied = addTaskCoinsToUser(userId, mapping.amount, 'purchase_credits');
    if (billing.pendingCreditPurchase && billing.pendingCreditPurchase.purchaseId === mapping.purchaseId) {
      billing.pendingCreditPurchase.status = 'paid';
      billing.pendingCreditPurchase.paid_at = new Date().toISOString();
    }
  }

  // Pack de Task Coins
  if (shouldApply && mapping.kind === 'taskcoins_pack') {
    applied = addTaskCoinsToUser(userId, mapping.amount, `pack_${mapping.packId}`);
    if (billing.pendingCreditPurchase && billing.pendingCreditPurchase.purchaseId === mapping.checkoutId) {
      billing.pendingCreditPurchase.status = 'paid';
      billing.pendingCreditPurchase.paid_at = new Date().toISOString();
    }
  }

  // Plano SaaS Task Coins (upfront)
  if (shouldApply && mapping.kind === 'taskcoins_subscription') {
    applied = addTaskCoinsToUser(userId, mapping.amount, `subscription_${mapping.subscriptionId}`);
    billing.taskCoinsPlan = {
      ...(billing.taskCoinsPlan || {}),
      status: 'active',
      subscriptionId: mapping.subscriptionId,
      months: mapping.months,
      coinsPerMonth: mapping.coinsPerMonth,
      totalCoins: mapping.amount,
      paymentLinkId,
      activated_at: new Date().toISOString(),
      note: 'MVP: créditos entregues upfront no pagamento.'
    };
  }

  // Task Talk add-on
  if (shouldApply && mapping.kind === 'tasktalk') {
    const autoActivate = TASKTALK_AUTO_ACTIVATE_ON_PAYMENT;
    updateUserById(userId, {
      tasktalk_status: autoActivate ? 'active' : 'pending',
      tasktalk_enabled: autoActivate
    });
    billing.addons = billing.addons || {};
    billing.addons.tasktalk = {
      ...(billing.addons.tasktalk || {}),
      status: autoActivate ? 'active' : 'pending',
      activated_at: new Date().toISOString()
    };
    applied = {
      tasktalk: {
        status: autoActivate ? 'active' : 'pending',
        autoActivate
      }
    };
  }

  saveBilling(userId, billing);

  return { status: 'received', userId, eventType, paymentLinkId, applied };
}

