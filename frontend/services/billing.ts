import { API_URL } from './api';

function getAuthHeader() {
  const token = localStorage.getItem('taskdun_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
      ...(options.headers || {}),
    },
  });

  const text = await response.text().catch(() => '');
  if (!response.ok) {
    throw new Error(text || `HTTP ${response.status}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
}

// ============================================================
// TIPOS — alinhados com billing.service.js do backend
// ============================================================

export interface TaskCoinPack {
  packId: string;
  coins: number;
  priceBrl: number;
  unitPriceBrl: number;
  discountPct: number;
  pensesIncluded: number;
  displayName: string;
}

export interface TaskCoinSubscription {
  subscriptionId: string;
  planName: string;
  months: number;
  coinsPerMonth: number;
  monthlyPriceBrl: number;
  totalCoins: number;
  totalPriceBrl: number;
  unitPriceBrl: number;
  discountPct: number;
  pensesIncluded: number;
  displayName: string;
}

export interface PlansResponse {
  success: boolean;
  plans?: Array<{ planId: string; priceCents: number; billingCycle: string; entitlements: object }>;
  taskCoins?: {
    basePriceBrl: number;
    penseCostTC: number;
    avulso: {
      minPurchase: number;
      maxAvulso: number;
      unitPriceBrl: number;
      description: string;
    };
    packs: TaskCoinPack[];
    subscriptions: TaskCoinSubscription[];
  };
  error?: string;
}

export interface BalanceResponse {
  success: boolean;
  taskCoinsBalance: number;
  penseCostTC: number;
  pensesAvailable: number;
  canRunPense: boolean;
  error?: string;
}

export interface CheckoutResponse {
  success: boolean;
  checkoutUrl?: string;
  checkoutId?: string;
  error?: string;
}

export interface CouponValidationResponse {
  success: boolean;
  valid: boolean;
  discountPct?: number;
  code?: string;
  reason?: string;
  error?: string;
}

export interface AdminTaskCoinsSnapshotResponse {
  success: boolean;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
    company_name?: string | null;
    task_coins: number;
  };
  balance?: number;
  penseCostTC?: number;
  snapshot?: any;
  transactions?: Array<{
    id: string;
    type: 'credit' | 'deduction' | string;
    amount: number;
    reason?: string;
    balanceBefore?: number;
    balanceAfter?: number;
    timestamp?: string;
  }>;
  error?: string;
}

export interface AdminCouponDefinition {
  code: string;
  discountPct: number;
  maxUses: number | null;
  firstPurchaseOnly: boolean;
  expiresAfterHours: number | null;
  description: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
  usageCount?: number;
}

// ============================================================
// API CALLS
// ============================================================

/**
 * GET /api/billing/plans
 * Retorna catálogo completo: avulso, packs, subscriptions com preços
 */
export async function listPlans(): Promise<PlansResponse> {
  return requestJson<PlansResponse>('/billing/plans', { method: 'GET' });
}

/**
 * GET /api/billing/me
 * Retorna snapshot de billing do usuário logado
 */
export async function getBillingSnapshot() {
  return requestJson<{
    success: boolean;
    plan?: string;
    entitlements?: {
      clientsLimit: number;
      runsMonthlyLimit: number;
      taskCoinsBalance: number;
      pensesAvailable: number;
    };
    billing?: object;
    error?: string;
  }>('/billing/me', { method: 'GET' });
}

/**
 * GET /api/billing/balance
 * Retorna saldo de Task Coins + quantos P.E.N.S.E. podem ser rodados
 */
export async function getTaskCoinsBalance(): Promise<BalanceResponse> {
  return requestJson<BalanceResponse>('/billing/balance', { method: 'GET' });
}

/**
 * POST /api/billing/credits/purchase
 * Compra Task Coins no modelo avulso (10-99 TC) ou via packId
 */
export async function purchaseAvulsoCredits(amountTc: number): Promise<CheckoutResponse> {
  return requestJson<CheckoutResponse>('/billing/credits/purchase', {
    method: 'POST',
    body: JSON.stringify({ amount: amountTc }),
  });
}

/**
 * POST /api/billing/taskcoins/packs/checkout
 * Compra um Pack de Task Coins (100+, 300+, 500+, 700+)
 */
export async function checkoutTaskCoinPack(packId: string): Promise<CheckoutResponse> {
  return requestJson<CheckoutResponse>('/billing/taskcoins/packs/checkout', {
    method: 'POST',
    body: JSON.stringify({ packId }),
  });
}

/**
 * POST /api/billing/taskcoins/subscriptions/checkout
 * Assina um plano SaaS (6M ou 12M)
 */
export async function checkoutTaskCoinSubscription(subscriptionId: string): Promise<CheckoutResponse> {
  return requestJson<CheckoutResponse>('/billing/taskcoins/subscriptions/checkout', {
    method: 'POST',
    body: JSON.stringify({ subscriptionId }),
  });
}

/**
 * POST /api/billing/tasktalk/checkout
 * Checkout do add-on Task Talk
 */
export async function createTaskTalkCheckout(): Promise<CheckoutResponse> {
  return requestJson<CheckoutResponse>('/billing/tasktalk/checkout', { method: 'POST' });
}

/**
 * POST /api/billing/coupon/validate
 * Valida um cupom de desconto (Jera's Method, etc.)
 */
export async function validateCoupon(code: string): Promise<CouponValidationResponse> {
  return requestJson<CouponValidationResponse>('/billing/coupon/validate', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

/**
 * POST /api/billing/taskcoins/packs/checkout (com cupom)
 * Compra um Pack com desconto via cupom
 */
export async function checkoutTaskCoinPackWithCoupon(packId: string, couponCode: string): Promise<CheckoutResponse> {
  return requestJson<CheckoutResponse>('/billing/taskcoins/packs/checkout', {
    method: 'POST',
    body: JSON.stringify({ packId, couponCode }),
  });
}

/**
 * GET /api/billing/admin/users/:userId
 * Snapshot de Task Coins de um usuário (N1)
 */
export async function getAdminUserTaskCoins(userId: string): Promise<AdminTaskCoinsSnapshotResponse> {
  return requestJson<AdminTaskCoinsSnapshotResponse>(`/billing/admin/users/${userId}`, { method: 'GET' });
}

/**
 * POST /api/billing/admin/users/:userId/adjust
 * Ajuste manual de Task Coins (N1)
 */
export async function adjustAdminUserTaskCoins(
  userId: string,
  amount: number,
  reason: string
): Promise<{ success: boolean; operation?: string; newBalance?: number; error?: string }> {
  return requestJson<{ success: boolean; operation?: string; newBalance?: number; error?: string }>(
    `/billing/admin/users/${userId}/adjust`,
    {
      method: 'POST',
      body: JSON.stringify({ amount, reason }),
    }
  );
}

/**
 * GET /api/billing/admin/coupons
 * Lista cupons cadastrados (N1)
 */
export async function listAdminCoupons(): Promise<{ success: boolean; coupons?: AdminCouponDefinition[]; error?: string }> {
  return requestJson<{ success: boolean; coupons?: AdminCouponDefinition[]; error?: string }>('/billing/admin/coupons', { method: 'GET' });
}

/**
 * POST /api/billing/admin/coupons
 * Cria/edita cupom (N1)
 */
export async function upsertAdminCoupon(payload: {
  code: string;
  discountPct: number;
  maxUses?: number | null;
  firstPurchaseOnly?: boolean;
  expiresAfterHours?: number | null;
  description?: string;
  active?: boolean;
}): Promise<{ success: boolean; coupon?: AdminCouponDefinition; error?: string }> {
  return requestJson<{ success: boolean; coupon?: AdminCouponDefinition; error?: string }>('/billing/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * PATCH /api/billing/admin/coupons/:code/status
 * Ativa/inativa cupom (N1)
 */
export async function setAdminCouponStatus(
  code: string,
  active: boolean
): Promise<{ success: boolean; coupon?: AdminCouponDefinition; error?: string }> {
  return requestJson<{ success: boolean; coupon?: AdminCouponDefinition; error?: string }>(
    `/billing/admin/coupons/${encodeURIComponent(code)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }
  );
}
