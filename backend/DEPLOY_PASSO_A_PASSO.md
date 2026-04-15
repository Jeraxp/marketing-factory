# 🚀 DEPLOY PASSO A PASSO - SISTEMA DE BILLING

## ✅ PASSO 1: Localizar o arquivo ZIP

O arquivo `billing-deploy.zip` está em:

```
C:\Users\email\Desktop\taskdun_mvp\backend\billing-deploy.zip
```

---

## 📤 PASSO 2: Transferir para a VM

### Opção A: Via WinSCP (RECOMENDADO - Mais Fácil)

1. **Baixar WinSCP**: <https://winscp.net/eng/download.php>
2. **Abrir WinSCP**
3. **Conectar**:
   - Host: `[PREENCHER COM IP DA VM]`
   - User: `[PREENCHER COM USUÁRIO]`
   - Password/Key: `[PREENCHER]`
4. **Navegar localmente**:
   - `C:\Users\email\Desktop\taskdun_mvp\backend\`
5. **Navegar remotamente**:
   - `/tmp/`
6. **Arrastar e soltar**: `billing-deploy.zip` → `/tmp/`

### Opção B: Via PowerShell (Linha de Comando)

```powershell
# Navegar para a pasta CORRETA
cd C:\Users\email\Desktop\taskdun_mvp\backend

# Transferir (SUBSTITUA os valores)
scp billing-deploy.zip USUARIO@IP_DA_VM:/tmp/
```

**Exemplo**:

```powershell
scp billing-deploy.zip root@20.123.45.67:/tmp/
```

---

## 🔐 PASSO 3: Conectar via SSH na VM

```powershell
# SUBSTITUA com seus dados
ssh USUARIO@IP_DA_VM
```

**Exemplo**:

```powershell
ssh root@20.123.45.67
```

**Se usar chave .pem** (taskduncita_key.pem):

```powershell
ssh -i "C:\Users\email\Desktop\taskdun_mvp\taskduncita_key.pem" USUARIO@IP_DA_VM
```

---

## 📦 PASSO 4: Descompactar na VM (DENTRO DA VM via SSH)

```bash
# Navegar para o diretório do projeto
cd /caminho/taskdun_mvp/backend

# Descompactar o ZIP (sobrescreve arquivos existentes)
unzip -o /tmp/billing-deploy.zip

# Verificar arquivos
ls -la src/services/billing.service.js
ls -la src/routes/billing.routes.js
ls -la test-*.js

# Limpar ZIP
rm /tmp/billing-deploy.zip
```

---

## 🔧 PASSO 5: Validar .env na VM

```bash
# Ver configurações Asaas
cat .env | grep ASAAS

# DEVE MOSTRAR:
# ASAAS_ENV=sandbox
# ASAAS_API_KEY=<sua-chave>
# ASAAS_WEBHOOK_TOKEN=<seu-token>
```

**Se precisar editar**:

```bash
nano .env
# Editar → Ctrl+O (salvar) → Ctrl+X (sair)
```

---

## 🔄 PASSO 6: Reiniciar Servidor

```bash
# Ver processos rodando
pm2 list

# Reiniciar backend
pm2 restart taskdun-backend

# Ver logs
pm2 logs taskdun-backend --lines 50
```

**Aguardar mensagem**: `Server running on port 3000` (ou sua porta)

---

## ✅ PASSO 7: Testar Conexão Asaas

```bash
# Rodar teste
node test-asaas-connection.js

# ESPERAR (10-15 segundos):
# ✅ Conexão estabelecida com sucesso!
# ✅ Payment Link criada com sucesso!
# ✅ Payment Link de teste removida
```

**Se der erro**:

- Verificar `.env` (chaves corretas?)
- Verificar logs: `pm2 logs`

---

## 🌐 PASSO 8: Configurar Webhook no Asaas

1. **Login**: <https://sandbox.asaas.com/>
2. **Menu**: Configurações → Integrações → Webhooks
3. **Adicionar Webhook**:
   - **URL**: `https://api.taskdun.com/api/billing/webhooks/asaas`
   - **Eventos**:
     - ☑️ PAYMENT_CONFIRMED
     - ☑️ PAYMENT_RECEIVED
   - **Token** (opcional): Copiar de `.env` → `ASAAS_WEBHOOK_TOKEN`
4. **Salvar**

---

## 🧪 PASSO 9: Teste Final (Compra Real)

### Via Postman/Insomnia/Thunder Client

```http
POST https://api.taskdun.com/api/billing/taskcoins/packs/checkout
Authorization: Bearer <TOKEN_USUARIO>
Content-Type: application/json

{
  "packId": "PACK_100",
  "couponCode": "JERA50"
}
```

**Resposta esperada**:

```json
{
  "success": true,
  "checkoutUrl": "https://sandbox.asaas.com/c/xxxxx",
  "amount": 100,
  "value": 198.5,
  "originalValue": 397,
  "discountAmount": 198.5
}
```

**Completar pagamento**:

1. Abrir `checkoutUrl` no navegador
2. Simular pagamento (sandbox)
3. Aguardar 10-30 segundos
4. Verificar logs: `pm2 logs | grep "Task Coins"`

**Esperar**:

```
[Billing] Crédito: +100 TC para user xxx
```

---

## ✅ CHECKLIST FINAL

- [ ] ZIP transferido para VM (`/tmp/billing-deploy.zip`)
- [ ] SSH conectado na VM
- [ ] Arquivos descompactados no lugar
- [ ] `.env` validado (chaves corretas)
- [ ] Servidor reiniciado (`pm2 restart`)
- [ ] Teste de conexão passou (✅ Payment Link criada)
- [ ] Webhook configurado no Asaas
- [ ] Primeira compra de teste OK
- [ ] Task Coins creditadas automaticamente

---

## 🎯 SISTEMA PRONTO

Quando **TODOS** os itens acima estiverem marcados:

✅ **Sistema de billing funcionando**  
✅ **Orquestração com cobrança OK**  
✅ **Pronto para receber leads da campanha**

---

## 📞 SUPORTE

**Se travar em algum passo**, me chame que eu te ajudo!

Guarde este arquivo como referência para o deploy! 🚀

---

**Whatever it takes. Juntos somos maiores. TASKDUN!**
