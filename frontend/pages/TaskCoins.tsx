import React, { useState, useEffect, useCallback } from 'react';
import { Coins, TrendingUp, ShoppingCart, AlertCircle, Check, Loader2, Tag, Zap, Star, Crown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  listPlans,
  getTaskCoinsBalance,
  purchaseAvulsoCredits,
  checkoutTaskCoinPack,
  checkoutTaskCoinSubscription,
  checkoutTaskCoinPackWithCoupon,
  validateCoupon,
  type PlansResponse,
  type BalanceResponse,
  type TaskCoinPack,
  type TaskCoinSubscription,
} from '../services/billing';

const PACK_ICONS: Record<string, React.ReactNode> = {
  PACK_100: <Zap className="w-6 h-6" />,
  PACK_300: <TrendingUp className="w-6 h-6" />,
  PACK_500: <Star className="w-6 h-6" />,
  PACK_700: <Crown className="w-6 h-6" />,
};

const TaskCoins: React.FC = () => {
  const { user } = useAuth();
  const [plansData, setPlansData] = useState<PlansResponse | null>(null);
  const [balance, setBalance] = useState<BalanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [avulsoAmount, setAvulsoAmount] = useState(10);

  // Coupon state (Jera's Method)
  const [couponCode, setCouponCode] = useState('');
  const [couponValid, setCouponValid] = useState<{ valid: boolean; discountPct: number } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  // Tab: packs vs subscriptions
  const [activeTab, setActiveTab] = useState<'packs' | 'subscriptions'>('packs');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [plans, bal] = await Promise.all([
        listPlans().catch((e) => {
          console.error('Erro ao carregar planos:', e);
          return null;
        }),
        getTaskCoinsBalance().catch((e) => {
          console.error('Erro ao carregar saldo:', e);
          return { success: false, taskCoinsBalance: 0, pensesAvailable: 0, penseCostTC: 100, canRunPense: false } as BalanceResponse;
        }),
      ]);
      if (plans) setPlansData(plans);
      if (bal) setBalance(bal);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Falha ao carregar dados';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Helpers
  const tc = plansData?.taskCoins;
  const packs = tc?.packs || [];
  const subscriptions = tc?.subscriptions || [];
  const avulso = tc?.avulso;
  const basePriceBrl = tc?.basePriceBrl ?? 5.0;

  // ============================================================
  // HANDLERS
  // ============================================================

  const handlePurchaseAvulso = async () => {
    if (!avulso) return;
    if (avulsoAmount < avulso.minPurchase || avulsoAmount > avulso.maxAvulso) {
      setErrorMsg(`Valor deve estar entre ${avulso.minPurchase} e ${avulso.maxAvulso} Task Coins`);
      return;
    }
    try {
      setPurchasing('avulso');
      setStatusMsg(null);
      setErrorMsg(null);
      const result = await purchaseAvulsoCredits(avulsoAmount);
      if (!result?.checkoutUrl) throw new Error(result?.error || 'Falha ao iniciar checkout');
      window.open(result.checkoutUrl, '_blank', 'noopener');
      setStatusMsg(`Checkout aberto. Voce receberao ${avulsoAmount} Task Coins apos o pagamento.`);
      setAvulsoAmount(avulso.minPurchase);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Falha ao iniciar checkout';
      setErrorMsg(msg);
    } finally {
      setPurchasing(null);
    }
  };

  const handleBuyPack = async (packId: string) => {
    try {
      setPurchasing(packId);
      setStatusMsg(null);
      setErrorMsg(null);
      const result = couponValid?.valid
        ? await checkoutTaskCoinPackWithCoupon(packId, couponCode)
        : await checkoutTaskCoinPack(packId);
      if (!result?.checkoutUrl) throw new Error(result?.error || 'Falha ao iniciar checkout');
      window.open(result.checkoutUrl, '_blank', 'noopener');
      const pack = packs.find(p => p.packId === packId);
      setStatusMsg(`Checkout aberto para ${pack?.displayName || packId}. Seus Task Coins serao creditados apos o pagamento.`);
      setTimeout(() => loadData(), 5000);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : `Falha ao comprar pack ${packId}`;
      setErrorMsg(msg);
    } finally {
      setPurchasing(null);
    }
  };

  const handleSubscribe = async (subId: string) => {
    try {
      setPurchasing(subId);
      setStatusMsg(null);
      setErrorMsg(null);
      const result = await checkoutTaskCoinSubscription(subId);
      if (!result?.checkoutUrl) throw new Error(result?.error || 'Falha ao iniciar checkout');
      window.open(result.checkoutUrl, '_blank', 'noopener');
      const sub = subscriptions.find(s => s.subscriptionId === subId);
      setStatusMsg(`Checkout aberto para ${sub?.displayName || subId}. Sua assinatura ativara apos confirmacao do pagamento.`);
      setTimeout(() => loadData(), 5000);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : `Falha ao assinar plano ${subId}`;
      setErrorMsg(msg);
    } finally {
      setPurchasing(null);
    }
  };

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      setCouponLoading(true);
      setCouponValid(null);
      const result = await validateCoupon(couponCode.trim());
      if (result.valid && result.discountPct) {
        setCouponValid({ valid: true, discountPct: result.discountPct });
        setStatusMsg(`Cupom "${couponCode}" aplicado! ${result.discountPct}% de desconto na primeira compra.`);
      } else {
        setCouponValid({ valid: false, discountPct: 0 });
        setErrorMsg(result.reason || 'Cupom invalido');
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Erro ao validar cupom';
      setErrorMsg(msg);
      setCouponValid({ valid: false, discountPct: 0 });
    } finally {
      setCouponLoading(false);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0a0a0a] to-[#1a1a2e] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 text-taskdun-cyan animate-spin" />
          <p className="text-taskdun-cyan">Carregando Task Coins...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a0a0a] to-[#1a1a2e] py-12 px-6">
      <div className="max-w-6xl mx-auto space-y-10">

        {/* Header */}
        <div>
          <div className="flex items-center gap-3 mb-3">
            <Coins className="w-8 h-8 text-taskdun-cyan" />
            <h1 className="text-4xl font-bold text-white">Task Coins</h1>
          </div>
          <p className="text-taskdun-gray text-lg">Sua moeda para acelerar resultados com IA</p>
        </div>

        {/* Mensagens */}
        {statusMsg && (
          <div className="bg-green-900/30 border border-green-500/50 rounded-lg p-4 flex items-start gap-3">
            <Check className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
            <p className="text-green-100 text-sm">{statusMsg}</p>
          </div>
        )}
        {errorMsg && (
          <div className="bg-red-900/30 border border-red-500/50 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-100 text-sm">{errorMsg}</p>
          </div>
        )}

        {/* ============================================================ */}
        {/* 1. OFERTAS — Tabs: Packs | Planos SaaS (FIRST THING USER SEES) */}
        {/* ============================================================ */}
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('packs')}
            className={`px-6 py-3 rounded-lg font-bold transition ${activeTab === 'packs'
              ? 'bg-taskdun-cyan text-black'
              : 'bg-[#1a1a2e] text-taskdun-gray hover:text-white border border-taskdun-gray/20'
              }`}
          >
            Pacotes
          </button>
          <button
            onClick={() => setActiveTab('subscriptions')}
            className={`px-6 py-3 rounded-lg font-bold transition ${activeTab === 'subscriptions'
              ? 'bg-purple-600 text-white'
              : 'bg-[#1a1a2e] text-taskdun-gray hover:text-white border border-taskdun-gray/20'
              }`}
          >
            Planos Mensais
          </button>
        </div>

        {/* PACKS TAB */}
        {activeTab === 'packs' && (
          <>
            {/* Grid de Packs (FIRST — hero section) */}
            {packs.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-white mb-6">Packs Recomendados</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                  {packs.map((pack: TaskCoinPack) => {
                    const finalPrice = couponValid?.valid
                      ? pack.priceBrl * (1 - couponValid.discountPct / 100)
                      : pack.priceBrl;
                    return (
                      <div
                        key={pack.packId}
                        className="bg-[#1a1a2e] border border-taskdun-cyan/20 hover:border-taskdun-cyan/50 rounded-xl p-6 transition group relative overflow-hidden"
                      >
                        {/* Discount badge */}
                        {pack.discountPct > 0 && (
                          <div className="absolute top-3 right-3 bg-green-500/20 border border-green-500/50 rounded-full px-3 py-1">
                            <span className="text-green-400 font-bold text-xs">{pack.discountPct.toFixed(0)}% OFF</span>
                          </div>
                        )}

                        {/* Coupon badge */}
                        {couponValid?.valid && (
                          <div className="absolute top-3 left-3 bg-yellow-500/20 border border-yellow-500/50 rounded-full px-3 py-1">
                            <span className="text-yellow-400 font-bold text-xs">+{couponValid.discountPct}% cupom</span>
                          </div>
                        )}

                        <div className="text-taskdun-cyan mb-3">{PACK_ICONS[pack.packId] || <Coins className="w-6 h-6" />}</div>
                        <h3 className="text-2xl font-bold text-white mb-1">{pack.coins} TC</h3>
                        <p className="text-taskdun-gray text-sm mb-3">{pack.displayName} &middot; {pack.pensesIncluded} P.E.N.S.E.</p>

                        {couponValid?.valid ? (
                          <>
                            <p className="text-taskdun-gray text-sm line-through">R$ {pack.priceBrl.toFixed(2)}</p>
                            <p className="text-2xl font-bold text-taskdun-cyan mb-1">R$ {finalPrice.toFixed(2)}</p>
                          </>
                        ) : (
                          <p className="text-2xl font-bold text-taskdun-cyan mb-1">R$ {pack.priceBrl.toFixed(2)}</p>
                        )}
                        <p className="text-taskdun-gray text-xs mb-2">R$ {pack.unitPriceBrl.toFixed(2)} / TC</p>

                        {/* Economia */}
                        {(() => {
                          const fullPrice = pack.coins * basePriceBrl;
                          const savings = fullPrice - (couponValid?.valid ? finalPrice : pack.priceBrl);
                          return savings > 0 ? (
                            <p className="text-green-400 text-xs font-semibold mb-4">
                              Economia de R$ {savings.toFixed(2)}
                            </p>
                          ) : <div className="mb-4" />;
                        })()}

                        <button
                          onClick={() => handleBuyPack(pack.packId)}
                          disabled={purchasing === pack.packId}
                          className="w-full bg-taskdun-cyan hover:bg-taskdun-cyan/80 disabled:bg-taskdun-gray/30 text-black font-bold py-2.5 rounded-lg transition flex items-center justify-center gap-2"
                        >
                          {purchasing === pack.packId ? (
                            <><Loader2 className="w-4 h-4 animate-spin" /> Processando...</>
                          ) : (
                            'Comprar Pack'
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* ============================================================ */}
        {/* SUBSCRIPTIONS TAB */}
        {/* ============================================================ */}
        {activeTab === 'subscriptions' && subscriptions.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Planos de Assinatura</h2>
            <p className="text-taskdun-gray mb-8">Descontos progressivos para quem quer escalar com consistencia</p>

            {/* 6 meses */}
            {subscriptions.filter(s => s.months === 6).length > 0 && (
              <>
                <h3 className="text-lg font-bold text-purple-400 mb-4">6 Meses</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
                  {subscriptions.filter(s => s.months === 6).map((sub: TaskCoinSubscription) => (
                    <SubscriptionCard key={sub.subscriptionId} sub={sub} purchasing={purchasing} onSubscribe={handleSubscribe} />
                  ))}
                </div>
              </>
            )}

            {/* 12 meses */}
            {subscriptions.filter(s => s.months === 12).length > 0 && (
              <>
                <h3 className="text-lg font-bold text-purple-400 mb-4">12 Meses <span className="text-green-400 text-sm font-normal ml-2">Melhor custo-beneficio</span></h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
                  {subscriptions.filter(s => s.months === 12).map((sub: TaskCoinSubscription) => (
                    <SubscriptionCard key={sub.subscriptionId} sub={sub} purchasing={purchasing} onSubscribe={handleSubscribe} isBestValue />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. CUPOM DE DESCONTO */}
        {/* ============================================================ */}
        <div className="bg-[#1a1a2e] border border-yellow-500/30 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Tag className="w-5 h-5 text-yellow-400" />
            <h3 className="text-lg font-bold text-white">Cupom de Desconto</h3>
          </div>
          <p className="text-taskdun-gray text-sm mb-4">Tem um codigo promocional? Aplique aqui para desconto na primeira compra.</p>
          <div className="flex gap-3">
            <input
              type="text"
              placeholder="Ex: TASKDUN30"
              value={couponCode}
              onChange={(e) => {
                setCouponCode(e.target.value.toUpperCase());
                setCouponValid(null);
              }}
              className="flex-1 bg-[#0a0a0a] border border-taskdun-gray/30 rounded-lg px-4 py-2.5 text-white placeholder-taskdun-gray/50 focus:border-yellow-500/50 focus:outline-none"
              aria-label="Codigo do cupom"
            />
            <button
              onClick={handleValidateCoupon}
              disabled={couponLoading || !couponCode.trim()}
              className="bg-yellow-500 hover:bg-yellow-400 disabled:bg-taskdun-gray/30 text-black font-bold px-6 py-2.5 rounded-lg transition flex items-center gap-2"
            >
              {couponLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aplicar'}
            </button>
          </div>
          {couponValid?.valid && (
            <div className="mt-3 flex items-center gap-2 text-green-400 text-sm">
              <Check className="w-4 h-4" />
              <span>Cupom valido! {couponValid.discountPct}% de desconto aplicado.</span>
            </div>
          )}
          {couponValid && !couponValid.valid && (
            <div className="mt-3 flex items-center gap-2 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4" />
              <span>Cupom invalido ou expirado.</span>
            </div>
          )}
        </div>

        {/* ============================================================ */}
        {/* 3. COMPRA AVULSA */}
        {/* ============================================================ */}
        {avulso && (
          <div className="bg-[#1a1a2e] border border-taskdun-gray/20 rounded-xl p-6">
            <h2 className="text-xl font-bold text-white mb-4">Compra Avulsa ({avulso.minPurchase}-{avulso.maxAvulso} TC)</h2>
            <div className="bg-[#0a0a0a] rounded-lg p-5 mb-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-taskdun-gray">Quantidade:</span>
                <span className="text-taskdun-cyan font-bold text-lg">{avulsoAmount} TC = R$ {(avulsoAmount * avulso.unitPriceBrl).toFixed(2)}</span>
              </div>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min={avulso.minPurchase}
                  max={avulso.maxAvulso}
                  value={avulsoAmount}
                  onChange={(e) => setAvulsoAmount(parseInt(e.target.value))}
                  className="flex-1 h-2 bg-taskdun-gray/30 rounded-lg accent-taskdun-cyan cursor-pointer"
                  aria-label="Quantidade de Task Coins"
                />
                <input
                  type="number"
                  min={avulso.minPurchase}
                  max={avulso.maxAvulso}
                  value={avulsoAmount}
                  onChange={(e) => setAvulsoAmount(Math.max(avulso.minPurchase, Math.min(avulso.maxAvulso, parseInt(e.target.value) || avulso.minPurchase)))}
                  className="w-20 bg-[#1a1a2e] border border-taskdun-gray/30 rounded px-3 py-2 text-taskdun-cyan text-center"
                  aria-label="Numero de Task Coins"
                />
              </div>
            </div>
            <button
              onClick={handlePurchaseAvulso}
              disabled={purchasing === 'avulso'}
              className="w-full bg-taskdun-cyan hover:bg-taskdun-cyan/80 disabled:bg-taskdun-gray/30 text-black font-bold py-3 rounded-lg transition flex items-center justify-center gap-2"
            >
              {purchasing === 'avulso' ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Processando...</>
              ) : (
                <><ShoppingCart className="w-5 h-5" /> Comprar {avulsoAmount} TC por R$ {(avulsoAmount * avulso.unitPriceBrl).toFixed(2)}</>
              )}
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* 4. SALDO ATUAL (LAST) */}
        {/* ============================================================ */}
        {balance && (
          <div className="bg-gradient-to-r from-taskdun-cyan/10 to-purple-500/10 border border-taskdun-cyan/30 rounded-xl p-6">
            <h2 className="text-lg font-bold text-white mb-4">Seu Saldo</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div>
                <p className="text-taskdun-gray text-xs uppercase tracking-wider mb-1">Saldo</p>
                <p className="text-3xl font-bold text-taskdun-cyan">{balance.taskCoinsBalance ?? 0}</p>
                <p className="text-taskdun-gray text-xs mt-0.5">Task Coins</p>
              </div>
              <div>
                <p className="text-taskdun-gray text-xs uppercase tracking-wider mb-1">P.E.N.S.E. Disponiveis</p>
                <p className="text-3xl font-bold text-purple-400">{balance.pensesAvailable ?? 0}</p>
                <p className="text-taskdun-gray text-xs mt-0.5">{balance.penseCostTC ?? 100} TC por P.E.N.S.E.</p>
              </div>
              <div>
                <p className="text-taskdun-gray text-xs uppercase tracking-wider mb-1">Valor Base</p>
                <p className="text-3xl font-bold text-green-400">R$ {basePriceBrl.toFixed(2)}</p>
                <p className="text-taskdun-gray text-xs mt-0.5">por Task Coin (avulso)</p>
              </div>
              <div>
                <p className="text-taskdun-gray text-xs uppercase tracking-wider mb-1">Status</p>
                <p className={`text-3xl font-bold ${balance.canRunPense ? 'text-green-400' : 'text-red-400'}`}>
                  {balance.canRunPense ? 'Ativo' : 'Sem saldo'}
                </p>
                <p className="text-taskdun-gray text-xs mt-0.5">{balance.canRunPense ? 'Pronto para gerar' : 'Adquira Task Coins'}</p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

// ============================================================
// SUB-COMPONENT: SubscriptionCard
// ============================================================

interface SubscriptionCardProps {
  sub: TaskCoinSubscription;
  purchasing: string | null;
  onSubscribe: (id: string) => void;
  isBestValue?: boolean;
}

const SubscriptionCard: React.FC<SubscriptionCardProps> = ({ sub, purchasing, onSubscribe, isBestValue }) => (
  <div className={`bg-[#1a1a2e] border rounded-xl p-6 transition relative ${isBestValue ? 'border-green-500/40 hover:border-green-500/70' : 'border-purple-500/20 hover:border-purple-500/50'
    }`}>
    {isBestValue && (
      <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-green-500 text-black text-xs font-bold px-4 py-1 rounded-full">
        MELHOR VALOR
      </div>
    )}
    {sub.discountPct > 0 && (
      <div className="bg-purple-500/20 border border-purple-500/50 rounded-full px-3 py-1 inline-block mb-3">
        <span className="text-purple-400 font-bold text-xs">{sub.discountPct.toFixed(0)}% DESC</span>
      </div>
    )}
    <h3 className="text-xl font-bold text-white mb-1">{sub.planName}</h3>
    <p className="text-taskdun-gray text-sm mb-4">{sub.months} meses &middot; {sub.coinsPerMonth} TC/mes</p>

    <p className="text-3xl font-bold text-purple-400 mb-0.5">R$ {sub.monthlyPriceBrl.toFixed(2)}<span className="text-sm font-normal text-taskdun-gray">/mes</span></p>
    <p className="text-taskdun-gray text-xs mb-2">Total: R$ {sub.totalPriceBrl.toFixed(2)} &middot; {sub.totalCoins} TC &middot; {sub.pensesIncluded} P.E.N.S.E.</p>

    {/* Economia total do plano */}
    {(() => {
      const fullPrice = sub.totalCoins * 5.00;
      const savings = fullPrice - sub.totalPriceBrl;
      return savings > 0 ? (
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg px-3 py-2 mb-4">
          <p className="text-green-400 text-sm font-bold text-center">
            Economia de R$ {savings.toFixed(2)}
          </p>
        </div>
      ) : <div className="mb-4" />;
    })()}

    <div className="space-y-2 mb-5">
      <div className="flex items-center gap-2 text-taskdun-gray text-sm">
        <Check className="w-4 h-4 text-purple-400 flex-shrink-0" />
        <span>{sub.totalCoins} Task Coins (entregues upfront)</span>
      </div>
      <div className="flex items-center gap-2 text-taskdun-gray text-sm">
        <Check className="w-4 h-4 text-purple-400 flex-shrink-0" />
        <span>{sub.pensesIncluded} P.E.N.S.E. completos</span>
      </div>
      <div className="flex items-center gap-2 text-taskdun-gray text-sm">
        <Check className="w-4 h-4 text-purple-400 flex-shrink-0" />
        <span>R$ {sub.unitPriceBrl.toFixed(2)} por TC (vs R$ 5,00 avulso)</span>
      </div>
    </div>

    <button
      onClick={() => onSubscribe(sub.subscriptionId)}
      disabled={purchasing === sub.subscriptionId}
      className={`w-full font-bold py-2.5 rounded-lg transition flex items-center justify-center gap-2 ${isBestValue
        ? 'bg-green-500 hover:bg-green-400 disabled:bg-taskdun-gray/30 text-black'
        : 'bg-purple-600 hover:bg-purple-500 disabled:bg-taskdun-gray/30 text-white'
        }`}
    >
      {purchasing === sub.subscriptionId ? (
        <><Loader2 className="w-4 h-4 animate-spin" /> Processando...</>
      ) : (
        'Assinar Plano'
      )}
    </button>
  </div>
);

export default TaskCoins;
