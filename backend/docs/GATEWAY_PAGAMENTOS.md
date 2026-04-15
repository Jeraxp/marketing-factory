# Gateway de Pagamentos (Taskdun MVP PRO)

## Objetivo
Estruturar billing para:
- **Assinatura por plano** (FREE → PRO → AGENCY)
- **Compra de créditos** (`task_coins`) como add-on
- **Webhooks idempotentes** (fonte da verdade do pagamento)
- Atualizar **entitlements** no usuário/tenant sem quebrar o MVP atual.

---

## Escopo do MVP (estado real do repo)
O backend já possui **billing funcional com Asaas** usando **Payment Links**:
- Planos e limites em `billing.service.js`
- Persistência em arquivo: `backend/data/billing/`
- Atualiza diretamente o **User** (plan, clients_limit, task_coins)

---

## Entitlements (o que o sistema permite)
São os limites consultados antes de liberar:
- criação de clientes
- execução da orquestração

No MVP, entitlements são derivados do **User**:
- `clients_limit`
- `task_coins`
- `runsMonthlyLimit` (previsto no plano, ainda não consumido no MVP)

---

## Provedor (Brasil)
**Asaas** (PIX, boleto, cartão, cobrança recorrente).

> O MVP está pronto para Asaas. A camada provider-agnostic pode ser criada depois.

---

## Modelos (MVP real)

### Plan (hardcoded)
`FREE`, `PRO`, `AGENCY`:
- `priceCents`
- `billingCycle: monthly`
- `entitlements` `{ clientsLimit, runsMonthlyLimit, taskCoinsMonthly }`

### Billing Snapshot (arquivo)
Arquivo: `backend/data/billing/billing_<userId>.json`
- `customer` (opcional)
- `subscription` (plan/status/checkoutId)
- `credits` (taskCoinsBalance)
- `addons` (tasktalk)
- `webhookEvents` (idempotência)

### Payment Link Index (arquivo)
Arquivo: `backend/data/billing/paymentlink_index.json`
Mapeia `paymentLinkId → { userId, kind, planId/purchaseId }`

---

## Endpoints (já implementados)
- `GET /api/billing/plans`
- `GET /api/billing/me`
- `POST /api/billing/checkout`
- `POST /api/billing/credits/purchase`
- `POST /api/billing/tasktalk/checkout`
- `POST /api/billing/webhooks/asaas` (público)

---

## Fluxos (MVP)

### 1) Upgrade de plano
1. Front chama `POST /api/billing/checkout` com `planId`
2. Backend cria **Payment Link** (Asaas)
3. Backend salva `paymentLinkId → userId`
4. Backend retorna `checkoutUrl`
5. **Webhook** confirma pagamento → atualiza `user.plan` e `user.clients_limit`

### 2) Compra de créditos
1. Front chama `POST /api/billing/credits/purchase` com `amount` (quantidade de coins)
2. Backend cria Payment Link (DETACHED)
3. Webhook `PAYMENT_CONFIRMED`/`PAYMENT_RECEIVED` credita `task_coins`

### 3) Add-on Task Talk
1. Front chama `POST /api/billing/tasktalk/checkout`
2. Backend cria Payment Link (RECURRENT)
3. Webhook ativa `tasktalk_status: pending` (fluxo de onboarding manual)

---

## Webhook (idempotência + segurança)
Implementado em `handleAsaasWebhook`:
- Validação opcional por `ASAAS_WEBHOOK_TOKEN`
- Idempotência via `payload.id` (fallback hash)
- Somente eventos `PAYMENT_CONFIRMED` / `PAYMENT_RECEIVED` aplicam mudanças

---

## Variáveis de ambiente (MVP)
- `ASAAS_API_KEY`
- `ASAAS_ENV` (`sandbox` | `production`)
- `ASAAS_API_BASE_URL` (override opcional)
- `ASAAS_WEBHOOK_TOKEN` (token de validação)
- `TASKCOIN_UNIT_PRICE_BRL`
- `TASKTALK_ADDON_PRICE_CENTS`
- `PAYMENTS_PROVIDER` (default: `asaas`)

---

## Observação de roadmap
Quando houver **Workspace** real, o billing passa a atualizar entitlements no workspace, mantendo os mesmos contratos e webhooks.

