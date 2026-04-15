# 🚀 DEPLOY RÁPIDO: Billing na VM

## ⚡ Comando Único (Copy/Paste)

```bash
# Na sua máquina local
cd c:\Users\email\Desktop\taskdun_mvp\backend
git add .
git commit -m "feat: sistema de billing Asaas validado + integração orquestração"
git push origin main

# Na VM (SSH)
cd /caminho/para/taskdun_mvp/backend
git pull origin main
pm2 restart taskdun-backend
pm2 logs taskdun-backend --lines 50
```

---

## ✅ Checklist Pré-Deploy (1 minuto)

- [x] `.env` corrigido (ASAAS_ENV=sandbox)
- [x] Testes locais passando (10/10)
- [x] Conexão Asaas validada
- [x] Orquestrador integrado
- [ ] Código commitado no Git

---

## 🔧 Configurar na VM (2 minutos)

### 1. Editar `.env`

```bash
nano .env
```

**Confirmar**:

```
ASAAS_ENV=sandbox  # ou production quando pronto
ASAAS_API_KEY=<sua-chave>
ASAAS_WEBHOOK_TOKEN=<seu-token>
```

### 2. Testar

```bash
node test-asaas-connection.js
```

**Esperar**:

```
✅ Conexão estabelecida com sucesso!
✅ Payment Link criada com sucesso!
```

---

## 🌐 Configurar Webhook Asaas (3 minutos)

1. Login: <https://sandbox.asaas.com/>
2. Configurações → Integrações → Webhooks
3. **URL**: `https://api.taskdun.com/api/billing/webhooks/asaas`
4. **Eventos**:
   - ☑️ PAYMENT_CONFIRMED
   - ☑️ PAYMENT_RECEIVED
5. **Token**: Usar valor de `ASAAS_WEBHOOK_TOKEN`
6. Salvar

---

## ✅ Validação Final (5 minutos)

### Teste 1: Compra de Pack

```bash
# Via Postman ou cURL
POST https://api.taskdun.com/api/billing/taskcoins/packs/checkout
Authorization: Bearer <token-usuario>
Content-Type: application/json

{
  "packId": "PACK_100",
  "couponCode": "JERA50"
}
```

**Esperar**: URL de checkout Asaas

### Teste 2: Simular Pagamento

- Abrir URL retornada
- Completar pagamento de teste
- Aguardar 10s
- Verificar logs: `pm2 logs | grep "Task Coins"`

**Esperar**:

```
[Billing] Crédito: +100 TC para user xxx
```

### Teste 3: Rodar Simbiose

```bash
POST https://api.taskdun.com/api/orchestrate
Authorization: Bearer <token-usuario>

{
  "taskMapping": { ... },
  "userId": "user_xxx"
}
```

**Esperar**:

- Saldo verificado
- 100 TC deduzidas
- P.E.N.S.E. + TVID + Chatbot gerados

---

## 🚨 Se Algo Der Errado

### Webhook não chega

```bash
# Testar manualmente
curl -X POST https://api.taskdun.com/api/billing/webhooks/asaas \
  -H "asaas-access-token: <seu-token>" \
  -H "Content-Type: application/json" \
  -d '{"event":"PAYMENT_CONFIRMED","payment":{"paymentLink":"test"}}'
```

### Orquestração não deduz

```bash
# Verificar logs
pm2 logs | grep -E "Task Coins|Saldo|Dedução"
```

### Servidor não reinicia

```bash
pm2 list
pm2 restart taskdun-backend --update-env
```

---

## 🎯 Pronto para Campanha

**Quando tudo passar**:

- ✅ Webhook configurado
- ✅ Compra de teste OK
- ✅ Coins creditadas automaticamente
- ✅ Orquestração com cobrança funcionando

**Deploy concluído! Sistema pronto para receber leads! 🚀**
