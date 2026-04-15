# Deploy na VM (MVP) — Taskdun + Typebot + (opcional) Chatwoot

Este guia prioriza **menos dor de cabeça** e um MVP **estável**:
- App Taskdun (frontend + backend) na VM
- Captação via **Typebot** (determinístico)
- Chatwoot opcional (suporte/CS)
- Azure Assistants **desligado** no MVP (evita threads/estado/fragilidade)

---

## Pré-requisitos na VM
- Ubuntu 22.04+ (recomendado)
- Docker + Docker Compose v2
- Domínios/subdomínios (sugestão):
  - `app.taskdun.com.br` (frontend)
  - `api.taskdun.com.br` (backend)
  - `bot.taskdun.com.br` (Typebot)
  - `chat.taskdun.com.br` (Chatwoot — opcional)

---

## 1) Variáveis de ambiente (MVP)

### Backend (`backend/.env`)
Obrigatório:
- Azure (Dunner/Taskelangelo/Nexus): `AZURE_*`
- OpenAI Images: `OPENAI_API_KEY`, `TASKDUN_IMAGES_PROVIDER=openai`, `OPENAI_IMAGE_MODEL=gpt-image-1`

Importante para MVP (desligar assistants):
- `ENABLE_AZURE_ASSISTANT_CREATION=false`

### Frontend (`frontend/.env`)
- `VITE_API_URL=https://api.taskdun.com.br/api` (ajuste pro seu domínio)

---

## 2) Build e execução (Docker Compose recomendado)

### Estrutura sugerida
Crie uma pasta na VM, por ex.:
- `/opt/taskdun/`
  - `taskdun_mvp/` (repo)
  - `compose/` (arquivos do deploy)

### Passo-a-passo (alto nível)
1. Clone o repo para `/opt/taskdun/taskdun_mvp`
2. Configure `backend/.env` e `frontend/.env`
3. Suba serviços com Compose (app + api + https):
   - `caddy` (TLS automático)
   - `backend`
   - `frontend`

> Se você quiser “TLS sem sofrimento”, recomendo usar **Caddy** como reverse-proxy (HTTPS automático).

### Comandos (VM)
Dentro da VM:

```bash
sudo mkdir -p /opt/taskdun
sudo chown -R $USER:$USER /opt/taskdun
```

Copie o projeto para `/opt/taskdun/taskdun_mvp` (via `scp` do seu PC).

Depois, na VM:

```bash
cd /opt/taskdun/taskdun_mvp/deploy
docker compose up -d --build
```

Logs:

```bash
docker compose logs -f --tail=200
```

---

## 3) Typebot (MVP deteminístico)

### Fluxo recomendado (SPIN simplificado)
1) Apresentação + **primeiro nome**
2) Situação/Problema (S/P)
3) **WhatsApp**
4) Implicação (I)
5) Necessidade (N)
6) E-mail (opcional / opt-in)

### Integração com Taskdun
No MVP, você pode:
- Embutir Typebot no frontend via `iframe`
- Receber leads via webhook do Typebot no backend (endpoint simples)

---

## 4) Chatwoot (opcional)
Chatwoot é ótimo para CS, mas não é necessário para o MVP de captação.
Sugestão: instalar depois do Typebot estar rodando.

---

## 5) n8n + Evolution API (opcional para WhatsApp não-oficial)

Quando precisar integrar fluxos de WhatsApp fora da API oficial da Meta, use a stack dedicada:

- `deploy/docker-compose.automation.yml`
- `deploy/automation.env.fillme`
- `deploy/AUTOMATION_STACK_SETUP.md`

Resumo de subida:

```bash
cd /opt/taskdun/taskdun_mvp/deploy
cp automation.env.fillme automation.env
# edite automation.env com senhas/chaves
docker compose --env-file automation.env -f docker-compose.automation.yml up -d
docker compose -f docker-compose.yml up -d caddy
# ou: bash scripts/up_automation_stack.sh
```

Rotas esperadas:
- `https://n8n.taskdun.com.br`
- `https://wa.taskdun.com.br`

---

## 6) Checklist rápido de “go-live”
- [ ] `api.taskdun.com.br` responde `GET /` e `GET /api/alcateia/health`
- [ ] `app.taskdun.com.br` loga e lista clientes
- [ ] Orquestração gera P.E.N.S.E + TVID + 4 imagens (OpenAI)
- [ ] `bot.taskdun.com.br` abre Typebot e envia lead
- [ ] Backend recebe lead (ou planilha/CRM, dependendo do webhook)

