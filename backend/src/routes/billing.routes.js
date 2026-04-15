import express from 'express';
import { authenticateToken, findUserById, isSuperAdmin } from '../services/auth.service.js';
import {
  listPlans,
  getBillingSnapshotForUser,
  getTaskCoinsBalance,
  checkSufficientBalance,
  createCheckout,
  createTaskTalkCheckout,
  createTaskCoinPackCheckout,
  createTaskCoinSubscriptionCheckout,
  purchaseCredits,
  handleAsaasWebhook,
  validateCoupon,
  listCouponDefinitions,
  upsertCouponDefinition,
  setCouponDefinitionStatus,
  listTaskCoinTransactions,
  adminAdjustTaskCoins,
  PENSE_COST_TC,
  ORCHESTRATION_COST_TC
} from '../services/billing.service.js';

const router = express.Router();

/**
 * GET /api/billing/plans
 * Retorna catálogo completo: packs, planos SaaS, avulso
 */
router.get('/plans', (req, res) => {
  try {
    res.json({ success: true, ...listPlans() });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/billing/me
 * Retorna snapshot de billing + entitlements do usuário logado
 */
router.get('/me', authenticateToken, (req, res) => {
  try {
    const snapshot = getBillingSnapshotForUser(req.user.id);
    res.json({ success: true, ...snapshot });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/billing/balance
 * Retorna saldo de Task Coins + quantos P.E.N.S.E. o usuário pode rodar
 */
router.get('/balance', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    const requesterIsSuperAdmin = Boolean(
      (requester && isSuperAdmin(requester)) ||
      String(req.user?.role || '').toLowerCase() === 'admin'
    );

    const balance = getTaskCoinsBalance(req.user.id);
    const checkPense = checkSufficientBalance(req.user.id, PENSE_COST_TC);
    const checkOrchestration = checkSufficientBalance(req.user.id, ORCHESTRATION_COST_TC);

    if (requesterIsSuperAdmin) {
      return res.json({
        success: true,
        taskCoinsBalance: balance,
        penseCostTC: PENSE_COST_TC,
        orchestrationCostTC: ORCHESTRATION_COST_TC,
        pensesAvailable: 999999,
        orchestrationsAvailable: 999999,
        canRunPense: true,
        canRunOrchestration: true,
        adminUnlimited: true
      });
    }

    res.json({
      success: true,
      taskCoinsBalance: balance,
      penseCostTC: PENSE_COST_TC,
      orchestrationCostTC: ORCHESTRATION_COST_TC,
      pensesAvailable: Math.floor(balance / PENSE_COST_TC),
      orchestrationsAvailable: Math.floor(balance / ORCHESTRATION_COST_TC),
      canRunPense: checkPense.sufficient,
      canRunOrchestration: checkOrchestration.sufficient
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/checkout
 * Inicia checkout de plano (retorna link/instruções).
 */
router.post('/checkout', authenticateToken, (req, res) => {
  try {
    const { planId } = req.body || {};
    Promise.resolve(createCheckout({ userId: req.user.id, planId }))
      .then(result => res.json({ success: true, ...result }))
      .catch(error => res.status(400).json({ success: false, error: error.message }));
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/tasktalk/checkout
 * Inicia checkout do add-on Task Talk.
 */
router.post('/tasktalk/checkout', authenticateToken, (req, res) => {
  try {
    Promise.resolve(createTaskTalkCheckout({ userId: req.user.id }))
      .then(result => res.json({ success: true, ...result }))
      .catch(error => res.status(400).json({ success: false, error: error.message }));
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/credits/purchase
 * Compra créditos (task_coins).
 */
router.post('/credits/purchase', authenticateToken, (req, res) => {
  try {
    const { amount, packId } = req.body || {};
    Promise.resolve(purchaseCredits({ userId: req.user.id, amount, packId }))
      .then(result => res.json({ success: true, ...result }))
      .catch(error => res.status(400).json({ success: false, error: error.message }));
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/taskcoins/packs/checkout
 * Inicia checkout (Asaas) para um pack de Task Coins.
 * Aceita couponCode opcional para desconto (Jera's Method, etc.)
 */
router.post('/taskcoins/packs/checkout', authenticateToken, (req, res) => {
  try {
    const { packId, couponCode } = req.body || {};
    Promise.resolve(createTaskCoinPackCheckout({ userId: req.user.id, packId, couponCode: couponCode || null }))
      .then(result => res.json({ success: true, ...result }))
      .catch(error => res.status(400).json({ success: false, error: error.message }));
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/taskcoins/subscriptions/checkout
 * Inicia checkout (Asaas) para um plano 6/12 meses de Task Coins.
 */
router.post('/taskcoins/subscriptions/checkout', authenticateToken, (req, res) => {
  try {
    const { subscriptionId } = req.body || {};
    Promise.resolve(createTaskCoinSubscriptionCheckout({ userId: req.user.id, subscriptionId }))
      .then(result => res.json({ success: true, ...result }))
      .catch(error => res.status(400).json({ success: false, error: error.message }));
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/coupon/validate
 * Valida um cupom de desconto para o usuário logado.
 * Jera's Method: JERA50 = 50% na primeira compra (24h de validade).
 */
router.post('/coupon/validate', authenticateToken, (req, res) => {
  try {
    const { code } = req.body || {};
    if (!code || !String(code).trim()) {
      return res.status(400).json({ success: false, valid: false, reason: 'Código do cupom é obrigatório' });
    }
    const result = validateCoupon(req.user.id, code);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(400).json({ success: false, valid: false, error: error.message });
  }
});

/**
 * GET /api/billing/admin/coupons
 * Lista cupons de desconto cadastrados (apenas Super Admin)
 */
router.get('/admin/coupons', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }
    const coupons = listCouponDefinitions();
    res.json({ success: true, coupons });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/admin/coupons
 * Cria/edita cupom de desconto (apenas Super Admin)
 */
router.post('/admin/coupons', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }

    const coupon = upsertCouponDefinition(req.body || {});
    res.json({ success: true, coupon });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * PATCH /api/billing/admin/coupons/:code/status
 * Ativa/inativa cupom (apenas Super Admin)
 */
router.patch('/admin/coupons/:code/status', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }

    const active = req.body?.active;
    if (typeof active !== 'boolean') {
      return res.status(400).json({ success: false, error: 'Campo "active" deve ser booleano' });
    }

    const coupon = setCouponDefinitionStatus(req.params.code, active);
    res.json({ success: true, coupon });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/billing/admin/users/:userId
 * Snapshot + extrato de Task Coins de um usuário (apenas Super Admin)
 */
router.get('/admin/users/:userId', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }

    const userId = req.params.userId;
    const user = findUserById(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'Usuário não encontrado' });
    }

    const snapshot = getBillingSnapshotForUser(userId);
    const transactions = listTaskCoinTransactions(userId, 100);

    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        company_name: user.company_name || null,
        task_coins: Number(user.task_coins || 0)
      },
      balance: getTaskCoinsBalance(userId),
      penseCostTC: PENSE_COST_TC,
      orchestrationCostTC: ORCHESTRATION_COST_TC,
      snapshot,
      transactions
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/admin/users/:userId/adjust
 * Ajuste manual de Task Coins (apenas Super Admin)
 * Body: { amount: number, reason?: string }
 */
router.post('/admin/users/:userId/adjust', authenticateToken, (req, res) => {
  try {
    const requester = findUserById(req.user.id);
    if (!requester || !isSuperAdmin(requester)) {
      return res.status(403).json({ success: false, error: 'Acesso negado' });
    }

    const userId = req.params.userId;
    const amount = Number(req.body?.amount);
    const reason = String(req.body?.reason || 'admin_manual_adjustment');

    const result = adminAdjustTaskCoins(userId, amount, reason);
    res.json(result);
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/billing/webhooks/asaas
 * Webhook público (não requer auth). Deve validar assinatura/token.
 */
router.post('/webhooks/asaas', express.json({ type: '*/*' }), async (req, res) => {
  try {
    const result = await handleAsaasWebhook({
      headers: req.headers,
      payload: req.body
    });

    res.json({ success: true, ...result });
  } catch (error) {
    // webhook deve responder 200 sempre que possível; 400 só em caso de assinatura inválida
    const status = error.message?.toLowerCase().includes('assinatura') ? 400 : 200;
    res.status(status).json({ success: false, error: error.message });
  }
});

export default router;

