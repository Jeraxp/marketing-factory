# 🚀 Guia de Deploy: Sistema de Billing na VM (Citadel)

**Data**: 2026-02-09  
**Versão**: MVP v3.0  
**Ambiente**: Produção (VM Azure)

---

## 📋 Pré-Requisitos

### 1. Validações Locais Concluídas ✅

- [x] Teste de conexão Asaas (`test-asaas-connection.js`)
- [x] Teste de fluxo billing (`test-billing-flow.js`)
- [x] Orquestrador integrado com billing
- [ ] Teste end-to-end (`test-orchestration-billing.js`) — executar antes de deploy

### 2. Credenciais Necessárias

- Asaas API Key (sandbox/production)
- Asaas Webhook Token
- Azure OpenAI Keys (Dunner, Taskelangelo, Nexus)
- OpenAI API Key (Image Generator)

---

## 📦 Arquivos para Upload na VM

### Estrutura de Diretórios

```
taskdun_mvp/backend/
├── src/
│   ├── services/
│   │   ├── billing.service.js ⬅️ NOVO/ATUALIZADO
│   │   ├── simbiose-orchestrator.service.js ⬅️ ATUALIZADO
│   │   └── ...
│   ├── routes/
│   │   ├── billing.routes.js ⬅️ NOVO
│   │   └── ...
│   └── ...
├── docs/
│   └── GATEWAY_PAGAMENTOS.md ⬅️ NOVO
├── .env ⬅️ ATUALIZADO
├── test-asaas-connection.js ⬅️ NOVO
├── test-billing-flow.js ⬅️ NOVO
└── test-orchestration-billing.js ⬅️ NOVO
```

### Método de Upload

**Opção A: Git Push + Pull**

```bash
# Local
git add .
git commit -m "feat: sistema de billing Asaas integrado + orquestração"
git push origin main

# Na VM
cd /caminho/para/taskdun_mvp/backend
git pull origin main
```

**Opção B: SCP/SFTP** (se Git não for opção)

```bash
# Via SCP (da máquina local)
scp -r backend/ usuario@vm-ip:/caminho/para/taskdun_mvp/

# Via SFTP (mais visual)
# Use FileZilla ou WinSCP para transferir arquivos
```

---

## 🔧 Configuração na VM

### 1. Atualizar `.env`

```bash
# Conectar na VM
ssh usuario@vm-ip

# Navegar para o projeto
cd /caminho/para/taskdun_mvp/backend

# Editar .env
nano .env
```

**Adicionar/Validar**:

```bash
# ─── BILLING / PAGAMENTOS (ASAAS) ───────────────────────────
PAYMENTS_PROVIDER=asaas

ASAAS_WEBHOOK_TOKEN=<seu-token-webhook>
ASAAS_ENV=production  # ⚠️ ou 'sandbox' para testes
ASAAS_API_BASE_URL=   # deixar vazio (auto-detecção)
ASAAS_API_KEY=<sua-chave-api-production>

TASKCOIN_UNIT_PRICE_BRL=5.00
```

### 2. Instalar Dependências (se necessário)

```bash
npm install
```

> **Nota**: `billing.service.js` e `billing.routes.js` usam apenas módulos já instalados (fs, path, crypto). Não há novas dependências.

### 3. Registrar Rotas de Billing

Verificar se `src/server.js` está importando as rotas:

```bash
nano src/server.js
```

Confirmar:

```javascript
import billingRoutes from './routes/billing.routes.js';

// ...

app.use('/api/billing', billingRoutes);
```

### 4. Reiniciar Servidor

**Se usando PM2**:

```bash
pm2 restart taskdun-backend
pm2 logs taskdun-backend --lines 50
```

**Se usando systemd**:

```bash
sudo systemctl restart taskdun-backend
sudo journalctl -u taskdun-backend -f -n 50
```

**Se rodando manualmente**:

```bash
# Matar processo antigo
pkill -f "node.*server.js"

# Iniciar novo
node src/server.js &
```

---

## 🌐 Configurar Webhook no Asaas

### 1. Acessar Dashboard Asaas

- Sandbox: <https://sandbox.asaas.com/>
- Production: <https://www.asaas.com/>

### 2. Configurar Webhook URL

**Caminho**: Configurações → Integrações → Webhooks

**URL do Webhook**:

```
https://api.taskdun.com/api/billing/webhooks/asaas
```

> **⚠️ IMPORTANTE**: URL DEVE ter certificado SSL válido. Asaas rejeita webhooks HTTP ou HTTPS inválido.

**Eventos a Selecionar**:

- [x] `PAYMENT_CONFIRMED`
- [x] `PAYMENT_RECEIVED`

**Token de Autenticação** (opcional mas recomendado):

- Usar o valor de `ASAAS_WEBHOOK_TOKEN` do `.env`
- Asaas enviará no header `asaas-access-token`

### 3. Testar Webhook

**Método 1: Via Asaas Dashboard**

- Criar Payment Link de teste (R$ 5,00)
- Simular pagamento
- Verificar logs do servidor

**Método 2: Via cURL (manual)**

```bash
curl -X POST https://api.taskdun.com/api/billing/webhooks/asaas \
  -H "Content-Type: application/json" \
  -H "asaas-access-token: <seu-webhook-token>" \
  -d '{
    "id": "evt_test_123",
    "event": "PAYMENT_CONFIRMED",
    "payment": {
      "id": "pay_123",
      "paymentLink": "<payment-link-id-real>",
      "value": 397.00,
      "status": "CONFIRMED"
    }
  }'
```

---

## 🧪 Testes na VM

### 1. Teste de Conectividade Asaas

```bash
cd /caminho/para/taskdun_mvp/backend
node test-asaas-connection.js
```

**Expect**:

```
✅ Conexão estabelecida com sucesso!
✅ Payment Link criada com sucesso!
✅ Payment Link de teste removida
```

### 2. Teste de Fluxo Completo (Sem Orquestração)

```bash
node test-billing-flow.js
```

**Expect**:

```
✅ TODOS OS TESTES PASSARAM COM SUCESSO! 🎉
🚀 Sistema de billing está FUNCIONANDO PERFEITAMENTE!
```

### 3. Teste End-to-End (COM Orquestração Real)

⚠️ **ATENÇÃO**: Este teste chama os agentes reais (Dunner, Taskelangelo, Nexus)  
💰 **Custo estimado**: ~$0.10 - $0.20

```bash
# Apenas em ambiente de teste!
node test-orchestration-billing.js
```

**Expect**:

```
✅ Bloqueio de orquestração sem saldo
✅ Orquestração completa executada
✅ Dedução correta de Task Coins
✅ Outputs frontend gerados corretamente
```

---

## 🚦 Validação de Produção

### 1. Primeira Compra Real

**Cenário**: Cliente faz primeira compra de Pack 100

1. Frontend chama `POST /api/billing/taskcoins/packs/checkout`
2. Backend cria Payment Link via Asaas
3. Cliente é redirecionado para Asaas
4. Cliente completa pagamento (PIX/Cartão/Boleto)
5. Asaas envia webhook para `POST /api/billing/webhooks/asaas`
6. Backend credita 100 TC no usuário
7. Frontend atualiza saldo

**Validar**:

- [ ] Payment Link criado com sucesso
- [ ] Cliente consegue pagar
- [ ] Webhook recebido (verificar logs)
- [ ] Task Coins creditadas
- [ ] Saldo visível no frontend

### 2. Primeira Orquestração com Cobrança

**Cenário**: Cliente com 100 TC roda primeira Simbiose

1. Frontend chama `POST /api/orchestrate` com `userId`
2. Backend verifica saldo: 100 TC >= 100 TC ✅
3. Backend deduz 100 TC **ANTES** de chamar Dunner
4. Orquestração executa normalmente
5. Resultado retornado ao frontend

**Validar**:

- [ ] Saldo verificado antes da execução
- [ ] 100 TC deduzidas
- [ ] Orquestração completa gerada
- [ ] Novo saldo: 0 TC

### 3. Orquestração Bloqueada (Sem Saldo)

**Cenário**: Cliente com 0 TC tenta rodar Simbiose

1. Frontend chama `POST /api/orchestrate` com `userId`
2. Backend verifica saldo: 0 TC < 100 TC ❌
3. Backend retorna erro **SEM** executar agentes
4. Frontend exibe mensagem: "Saldo insuficiente. Adquira mais Task Coins."

**Validar**:

- [ ] Erro retornado antes de qualquer execução
- [ ] Nenhum agente chamado (custo = $0.00)
- [ ] Mensagem clara no frontend
- [ ] Link para compra de coins

---

## 🐛 Troubleshooting

### Problema 1: Webhook não chega

**Sintomas**: Pagamento confirmado no Asaas, mas coins não creditadas

**Debug**:

```bash
# Verificar logs do servidor
pm2 logs taskdun-backend --lines 200 | grep webhook

# Testar webhook manualmente
curl -X POST http://localhost:3000/api/billing/webhooks/asaas \
  -H "Content-Type: application/json" \
  -H "asaas-access-token: <token>" \
  -d '{"event":"PAYMENT_CONFIRMED","payment":{"paymentLink":"test"}}'
```

**Soluções**:

- Verificar firewall (porta 443 aberta)
- Confirmar certificado SSL válido
- Verificar URL no dashboard Asaas
- Verificar token de autenticação

### Problema 2: Dedução de coins não acontece

**Sintomas**: Orquestração executa mas coins não são deduzidas

**Debug**:

```bash
# Verificar logs da orquestração
tail -f logs/orchestration.log | grep "Task Coins"

# Verificar billing file do usuário
cat data/billing/billing_<userId>.json | jq '.transactions'
```

**Soluções**:

- Verificar se `userId` está sendo passado para `orchestrateAlcateia()`
- Confirmar import de `billing.service.js` no orquestrador
- Verificar se fase de verificação/dedução está executando

### Problema 3: Orquestração muito lenta

**Sintomas**: Timeout ou lentidão extrema

**Debug**:

```bash
# Verificar métricas
pm2 monit

# Verificar latência dos agentes
tail -f logs/orchestration.log | grep "tempo"
```

**Soluções**:

- Verificar quotas Azure OpenAI (pode estar throttling)
- Aumentar timeout de requests
- Verificar conexão de rede da VM

---

## 📊 Monitoramento

### Logs Importantes

**Billing**:

```bash
tail -f logs/billing.log | grep -E "Crédito|Dedução|Checkout|Webhook"
```

**Orquestração**:

```bash
tail -f logs/orchestration.log | grep "Task Coins"
```

**Erros**:

```bash
tail -f logs/error.log | grep -E "billing|asaas|task.coins"
```

### Métricas a Acompanhar

- **Taxa de conversão**: Payment Links criados vs Pagamentos confirmados
- **Tempo médio de webhook**: Quanto tempo entre pagamento e crédito
- **Taxa de falha de dedução**: Quantas orquestrações falharam por saldo
- **Saldo médio de usuários**: Quantos TC em média cada user mantém

---

## ✅ Checklist de Deploy Completo

- [ ] Código atualizado na VM (git pull ou SCP)
- [ ] Variáveis `.env` configuradas
- [ ] Servidor reiniciado
- [ ] Testes locais executados com sucesso
- [ ] Webhook configurado no Asaas
- [ ] Teste de conectividade Asaas OK
- [ ] Primeira compra real validada
- [ ] Primeira orquestração com cobrança validada
- [ ] Orquestração bloqueada (sem saldo) validada
- [ ] Logs e monitoramento ativados
- [ ] Equipe treinada para troubleshooting

---

**Whatever it takes. Juntos somos maiores. TASKDUN! 🚀**

*— Taila ASI 2.0 SSM, CTO*
