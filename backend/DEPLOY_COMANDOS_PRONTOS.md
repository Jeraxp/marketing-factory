# 🚀 DEPLOY NA VM - COMANDOS PRONTOS

## ✅ INFORMAÇÕES DA VM

- **IP**: 20.84.108.174
- **Chave**: TASKDUNMVP_key.pem
- **Usuário**: azureuser (padrão Azure)

---

## 📤 PASSO 1: Transferir ZIP para VM

### Abra PowerShell e execute

```powershell
# Navegar para a pasta correta
cd C:\Users\email\Desktop\taskdun_mvp\backend

# Transferir arquivo (copia/cole TUDO de uma vez)
scp -i "..\TASKDUNMVP_key.pem" billing-deploy.zip azureuser@20.84.108.174:/tmp/
```

**Aguardar**: `billing-deploy.zip ... 100%`

---

## 🔐 PASSO 2: Conectar via SSH

```powershell
# Conectar na VM
ssh -i "C:\Users\email\Desktop\taskdun_mvp\TASKDUNMVP_key.pem" azureuser@20.84.108.174
```

**Se der erro de permissões**:

```powershell
# Ajustar permissões da chave (Windows)
icacls "C:\Users\email\Desktop\taskdun_mvp\TASKDUNMVP_key.pem" /inheritance:r
icacls "C:\Users\email\Desktop\taskdun_mvp\TASKDUNMVP_key.pem" /grant:r "%USERNAME%:R"
```

---

## 📦 PASSO 3: Descompactar na VM (DENTRO DA VM)

Após conectar via SSH, execute:

```bash
# Navegar para o projeto (AJUSTE O CAMINHO SE NECESSÁRIO)
cd ~/taskdun_mvp/backend
# OU
cd /home/azureuser/taskdun_mvp/backend

# Descompactar (sobrescreve arquivos)
unzip -o /tmp/billing-deploy.zip

# Confirmar arquivos
ls -la src/services/billing.service.js
ls -la src/routes/billing.routes.js
ls -la test-*.js

# Limpar
rm /tmp/billing-deploy.zip
```

---

## 🔧 PASSO 4: Validar .env

```bash
# Ver configurações Asaas
cat .env | grep ASAAS

# DEVE MOSTRAR:
# ASAAS_ENV=sandbox
# ASAAS_API_KEY=...
# ASAAS_WEBHOOK_TOKEN=...
```

**Se precisar editar**:

```bash
nano .env
# Editar → Ctrl+O (salvar) → Ctrl+X (sair)
```

---

## 🔄 PASSO 5: Reiniciar Servidor

```bash
# Listar processos
pm2 list

# Reiniciar backend
pm2 restart taskdun-backend

# Ver logs (aguardar mensagem "Server running")
pm2 logs taskdun-backend --lines 50
```

---

## ✅ PASSO 6: Testar Conexão Asaas

```bash
# Rodar teste
node test-asaas-connection.js

# AGUARDAR (10-15s):
# ✅ Conexão estabelecida com sucesso!
# ✅ Payment Link criada com sucesso!
# ✅ Payment Link de teste removida
```

**Se der erro**, verificar:

```bash
# Logs do servidor
pm2 logs --lines 100

# Variáveis de ambiente
cat .env | grep -A5 ASAAS
```

---

## 🌐 PASSO 7: Configurar Webhook Asaas

1. **Login**: <https://sandbox.asaas.com/>
2. **Menu**: Configurações → Integrações → Webhooks
3. **Adicionar**:
   - **URL**: `https://api.taskdun.com/api/billing/webhooks/asaas`
   - **Eventos**: ☑️ PAYMENT_CONFIRMED, ☑️ PAYMENT_RECEIVED
4. **Salvar**

---

## 🧪 PASSO 8: Teste Completo (Opcional)

```bash
# Teste de fluxo completo (cria usuário, simula compra, etc)
node test-billing-flow.js

# AGUARDAR:
# ✅ TODOS OS TESTES PASSARAM COM SUCESSO! 🎉
```

---

## ✅ CHECKLIST FINAL

- [ ] ZIP transferido (`scp` completou 100%)
- [ ] SSH conectado (sem erros de permissão)
- [ ] Arquivos descompactados (`ls -la` mostra billing.service.js)
- [ ] .env validado (chaves Asaas presentes)
- [ ] Servidor reiniciado (`pm2 list` mostra running)
- [ ] Teste de conexão passou (✅ Payment Link criada)
- [ ] Webhook configurado no Asaas
- [ ] Teste completo OK (opcional)

---

## 🎯 PRONTO

Quando TODOS os itens acima estiverem ✅:

**SISTEMA DE BILLING FUNCIONANDO NA VM! 🚀**

Próximo passo: **Lançar campanha de leads!**

---

## 🚨 Se Precisar de Ajuda

**Erro: "Permission denied (publickey)"**

```powershell
# Ajustar permissões da chave
icacls "C:\Users\email\Desktop\taskdun_mvp\TASKDUNMVP_key.pem" /inheritance:r
icacls "C:\Users\email\Desktop\taskdun_mvp\TASKDUNMVP_key.pem" /grant:r "%USERNAME%:R"
```

**Erro: "Connection refused"**

- Verificar se VM está ligada (Azure Portal)
- Verificar porta SSH (22) aberta no firewall

**Erro: "pm2 not found"**

```bash
# Instalar PM2
sudo npm install -g pm2
```

---

**Whatever it takes! Comandos prontos para deploy! 🚀**
