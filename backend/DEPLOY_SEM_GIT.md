# 🚀 DEPLOY DIRETO VIA SCP (SEM GIT)

## ⚡ Método Rápido: Transferir Arquivos para VM

### Arquivos para Copiar (9 arquivos essenciais)

```
backend/
├── src/services/billing.service.js
├── src/routes/billing.routes.js
├── .env
├── docs/GATEWAY_PAGAMENTOS.md
├── test-asaas-connection.js
├── test-billing-flow.js
├── test-orchestration-billing.js
├── DEPLOY_RAPIDO.md
└── CHECKLIST_LANCAMENTO.md
```

---

## 📦 Opção 1: Via WinSCP (Recomendado - Visual)

### 1. Baixar WinSCP

- <https://winscp.net/eng/download.php>
- Instalar e abrir

### 2. Conectar na VM

- **Host**: Seu IP da VM
- **User**: Seu usuário SSH
- **Password/Key**: Sua senha ou chave `.pem`
- **Conectar**

### 3. Transferir Arquivos

1. Navegar local: `C:\Users\email\Desktop\taskdun_mvp\backend`
2. Navegar remoto: `/caminho/para/taskdun_mvp/backend`
3. Arrastar e soltar os 9 arquivos acima
4. Confirmar sobrescrita: **Sim para todos**

---

## 📦 Opção 2: Via PowerShell SCP (Linha de Comando)

```powershell
# Navegar para o diretório
cd C:\Users\email\Desktop\taskdun_mvp\backend

# Definir variáveis
$VM_IP = "SEU_IP_DA_VM"
$VM_USER = "SEU_USUARIO"
$VM_PATH = "/caminho/para/taskdun_mvp/backend"

# Transferir arquivos
scp src/services/billing.service.js ${VM_USER}@${VM_IP}:${VM_PATH}/src/services/
scp src/routes/billing.routes.js ${VM_USER}@${VM_IP}:${VM_PATH}/src/routes/
scp .env ${VM_USER}@${VM_IP}:${VM_PATH}/
scp docs/GATEWAY_PAGAMENTOS.md ${VM_USER}@${VM_IP}:${VM_PATH}/docs/
scp test-*.js ${VM_USER}@${VM_IP}:${VM_PATH}/
scp DEPLOY_RAPIDO.md ${VM_USER}@${VM_IP}:${VM_PATH}/
scp CHECKLIST_LANCAMENTO.md ${VM_USER}@${VM_IP}:${VM_PATH}/
```

---

## 📦 Opção 3: Criar ZIP e Transferir

```powershell
# Criar ZIP com arquivos essenciais
Compress-Archive -Path `
  src/services/billing.service.js, `
  src/routes/billing.routes.js, `
  .env, `
  docs/GATEWAY_PAGAMENTOS.md, `
  test-asaas-connection.js, `
  test-billing-flow.js, `
  test-orchestration-billing.js, `
  DEPLOY_RAPIDO.md, `
  CHECKLIST_LANCAMENTO.md `
  -DestinationPath billing-deploy.zip -Force

# Transferir ZIP
scp billing-deploy.zip ${VM_USER}@${VM_IP}:/tmp/

# Na VM (SSH):
ssh ${VM_USER}@${VM_IP}
cd /caminho/para/taskdun_mvp/backend
unzip -o /tmp/billing-deploy.zip
rm /tmp/billing-deploy.zip
```

---

## 🔧 Depois da Transferência (NA VM)

### 1. SSH na VM

```bash
ssh usuario@vm-ip
```

### 2. Navegar para o projeto

```bash
cd /caminho/para/taskdun_mvp/backend
```

### 3. Validar arquivos transferidos

```bash
ls -la src/services/billing.service.js
ls -la src/routes/billing.routes.js
ls -la test-*.js
```

### 4. Confirmar .env

```bash
cat .env | grep ASAAS
# DEVE MOSTRAR:
# ASAAS_ENV=sandbox
# ASAAS_API_KEY=...
# ASAAS_WEBHOOK_TOKEN=...
```

### 5. Reiniciar servidor

```bash
pm2 restart taskdun-backend
pm2 logs --lines 50
```

### 6. Testar

```bash
node test-asaas-connection.js

# ESPERAR:
# ✅ Conexão estabelecida com sucesso!
# ✅ Payment Link criada com sucesso!
```

---

## ✅ Checklist Pós-Deploy

- [ ] Arquivos transferidos (verificar `ls -la`)
- [ ] `.env` com credenciais corretas
- [ ] Servidor reiniciado (`pm2 list`)
- [ ] Teste de conexão passou
- [ ] Webhook configurado no Asaas
- [ ] Primeira compra de teste OK

---

## 🚨 Se Precisar de Ajuda

**Ver permissões dos arquivos**:

```bash
chmod 644 src/services/billing.service.js
chmod 644 src/routes/billing.routes.js
chmod 600 .env  # Proteção extra para .env
```

**Ver logs em tempo real**:

```bash
pm2 logs taskdun-backend -f
```

**Restart com update-env**:

```bash
pm2 restart taskdun-backend --update-env
```

---

## 🎯 Próximo Passo

Após deploy validado → **Configurar webhook Asaas** (5 min)

Ver: `DEPLOY_RAPIDO.md` seção "Configurar Webhook Asaas"

---

**Whatever it takes! Deploy sem Git, na velocidade! 🚀**
