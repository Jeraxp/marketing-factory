# Stack de Automação na VM: n8n + Evolution API

Este guia sobe uma stack dedicada para automações com WhatsApp:
- `n8n` em `https://n8n.taskdun.com.br`
- `Evolution API` em `https://wa.taskdun.com.br`

Arquivos adicionados:
- `deploy/docker-compose.automation.yml`
- `deploy/automation.env.fillme`

## 1) Pré-requisitos

- Base stack já rodando (`deploy/docker-compose.yml`) para garantir a rede Docker `taskdun_web` e o Caddy.
- DNS apontando para a VM:
  - `n8n.taskdun.com.br`
  - `wa.taskdun.com.br`

## 2) Preparar variáveis

Na VM:

```bash
cd /opt/taskdun/taskdun_mvp/deploy
cp automation.env.fillme automation.env
nano automation.env
```

Preencha no mínimo:
- `N8N_BASIC_AUTH_PASSWORD`
- `EVOLUTION_API_KEY`
- `EVOLUTION_DB_PASSWORD`

## 3) Subir n8n + Evolution API

```bash
cd /opt/taskdun/taskdun_mvp/deploy
docker compose --env-file automation.env -f docker-compose.automation.yml up -d
```

Ou use o script pronto:

```bash
cd /opt/taskdun/taskdun_mvp/deploy
bash scripts/up_automation_stack.sh
```

## 4) Recarregar o Caddy (novas rotas)

```bash
cd /opt/taskdun/taskdun_mvp/deploy
docker compose -f docker-compose.yml up -d caddy
```

## 5) Validação

Status dos containers:

```bash
docker compose --env-file automation.env -f docker-compose.automation.yml ps
```

Logs:

```bash
docker compose --env-file automation.env -f docker-compose.automation.yml logs -f --tail=200
```

Testes HTTP:

```bash
curl -I https://n8n.taskdun.com.br
curl -I https://wa.taskdun.com.br
```

## 6) Comandos úteis

Reiniciar stack:

```bash
docker compose --env-file automation.env -f docker-compose.automation.yml restart
```

Parar stack:

```bash
docker compose --env-file automation.env -f docker-compose.automation.yml down
```

## 7) Segurança recomendada (go-live)

- Trocar senha `N8N_BASIC_AUTH_PASSWORD` por senha forte.
- Definir `EVOLUTION_API_KEY` longa e aleatória.
- Restringir acesso por IP no Caddy se necessário.
- Fazer backup dos volumes:
  - `taskdun_n8n_data`
  - `taskdun_evolution_postgres_data`
  - `taskdun_evolution_redis_data`
  - `taskdun_evolution_instances_data`
