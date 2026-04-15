# ✅ CHECKLIST FINAL: Sistema de Billing para Lançamento

**Data**: 2026-02-09  
**Objetivo**: Validar sistema antes da campanha de leads

---

## 🔒 Segurança e Estabilidade

### Backend

- [x] Billing service implementado e testado (10/10)
- [x] Orquestração integrada (verificação + dedução)
- [x] Tratamento de erros robusto
- [x] Logs detalhados implementados
- [x] Webhooks com idempotência
- [x] Proteções de segurança (token, saldo, cupons)

### Código

- [ ] Commit feito no Git
- [ ] Push para repositório remoto
- [ ] Branch main atualizada

---

## 🚀 Deploy na VM

### Pré-Deploy

- [ ] SSH conectado na VM
- [ ] Git pull executado
- [ ] `.env` atualizado com credenciais corretas
- [ ] Servidor reiniciado (PM2/systemd)

### Testes na VM

- [ ] `test-asaas-connection.js` passou
- [ ] Logs sem erros
- [ ] Endpoints respondendo (200 OK)

---

## 🌐 Configuração Asaas

### Webhook

- [ ] URL configurada: `https://api.taskdun.com/api/billing/webhooks/asaas`
- [ ] Eventos selecionados: PAYMENT_CONFIRMED, PAYMENT_RECEIVED
- [ ] Token configurado (mesmo do `.env`)
- [ ] SSL válido (HTTPS)

### Validação

- [ ] Payment Link de teste criado
- [ ] Pagamento simulado completado
- [ ] Webhook recebido (verificar logs)
- [ ] Task Coins creditadas automaticamente

---

## 💰 Fluxo de Pagamento

### Compra de Pack

- [ ] Cliente acessa painel
- [ ] Seleciona pack (100/300/500/700 TC)
- [ ] Aplica cupom JERA50 (se primeira compra)
- [ ] Redirected para Asaas
- [ ] Completa pagamento
- [ ] Webhook credita coins
- [ ] Saldo atualizado no painel

### Execução da Simbiose

- [ ] Saldo verificado ANTES da execução
- [ ] 100 TC deduzidas automaticamente
- [ ] Orquestração executa normalmente
- [ ] Outputs gerados: P.E.N.S.E., TVID, Chatbot, Criativos
- [ ] Novo saldo refletido

### Bloqueio sem Saldo

- [ ] Tentativa de execução sem saldo
- [ ] Erro retornado ANTES de chamar agentes
- [ ] Mensagem clara: "Saldo insuficiente. Adquira Task Coins"
- [ ] Nenhum custo incorrido ($0.00)

---

## 🎨 Frontend (Opcional para MVP)

### Se não houver UI de billing ainda

- [ ] Mockup/wireframe de painel de compra
- [ ] Mensagem de saldo insuficiente no frontend
- [ ] Link manual para checkout Asaas

### Se houver UI

- [ ] Componente de saldo visível
- [ ] Modal de compra funcionando
- [ ] Cupom aplicável
- [ ] Callback de sucesso implementado

---

## 📊 Monitoramento

### Logs

- [ ] Arquivo de log configurado
- [ ] Rotação de logs ativa (evitar disco cheio)
- [ ] Grep funcional: `grep "Task Coins" logs/app.log`

### Alertas (Opcional)

- [ ] Webhook falhou → notificação Slack/Email
- [ ] Orquestração falhou → alerta
- [ ] Saldo baixo usuário → avisar suporte

---

## 🚨 Plano B (Se Algo Falhar)

### Webhook não chega

- [ ] Processo de reconciliação manual documentado
- [ ] Script de crédito manual pronto (`admin-credit-adjustment.js`)
- [ ] Equipe treinada para executar

### Orquestração trava

- [ ] Rollback de dedução de coins (se aplicável)
- [ ] Timeout configurado (evitar travamento infinito)
- [ ] Mensagem de erro clara ao usuário

### Pagamento duplicado

- [ ] Idempotência de webhook validada
- [ ] Processo de estorno documentado
- [ ] Contato Asaas atualizado

---

## ✅ Critérios de Go-Live

### Mínimo Viável

- [x] Sistema de billing funcionando
- [x] Orquestração com cobrança OK
- [x] Bloqueio sem saldo funcionando
- [ ] Deploy na VM concluído
- [ ] Webhook configurado e testado
- [ ] Primeira compra real validada

### Recomendado

- [ ] Frontend com UI de billing
- [ ] Monitoramento e logs ativos
- [ ] Equipe treinada em troubleshooting
- [ ] Processo de suporte documentado

### Ideal

- [ ] Analytics de conversão
- [ ] Dashboard de métricas
- [ ] Emails transacionais
- [ ] Sistema de refund

---

## 🎯 Pronto para Campanha de Leads

**Quando TODOS os itens "Mínimo Viável" estiverem marcados**:

✅ Sistema está pronto para receber leads  
✅ Fluxo de pagamento validado  
✅ Orquestração com cobrança funcionando  
✅ Proteções de segurança ativas  

**LANÇAR CAMPANHA! 🚀**

---

**Whatever it takes. Juntos somos maiores. TASKDUN!**
