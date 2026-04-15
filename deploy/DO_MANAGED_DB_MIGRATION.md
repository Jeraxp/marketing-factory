# Taskdun -> DigitalOcean Managed Postgres (Runbook)

This runbook migrates **Typebot** and **Chatwoot** from local Postgres containers to a DigitalOcean Managed Postgres cluster with rollback safety.

## 0) Prerequisites

1. DigitalOcean Managed Postgres (PG16) created.
2. Databases created in cluster:
   - `typebot`
   - `chatwoot`
3. Trusted Sources include your app Droplet IPv4 (and IPv6 if needed).
4. Repo updated on VM at `/opt/taskdun/taskdun_mvp`.
5. Existing stack healthy before migration.

## 1) Prepare env files on VM

### Typebot (`deploy/typebot.env`)
Set managed URL in `DATABASE_URL` with SSL mode:

```env
DATABASE_URL=postgresql://<user>:<pass>@<host>:25060/typebot?sslmode=require
```

Keep other values unchanged.

### Chatwoot (`deploy/chatwoot.env`)
Keep current `CHATWOOT_DB_PASSWORD` for local fallback and add managed values:

```env
CHATWOOT_POSTGRES_HOST=<managed_host>
CHATWOOT_POSTGRES_PORT=25060
CHATWOOT_POSTGRES_USER=<managed_user>
CHATWOOT_POSTGRES_PASSWORD=<managed_password>
CHATWOOT_POSTGRES_DB=chatwoot
```

## 2) Make scripts executable

```bash
cd /opt/taskdun/taskdun_mvp/deploy
chmod +x scripts/*.sh
```

## 3) Backup first

```bash
./scripts/backup_stack_to_spaces.sh
```

Optional Spaces upload:

```bash
export SPACES_REGION=nyc3
export SPACES_BUCKET=taskdun-backups
export SPACES_KEY=...
export SPACES_SECRET=...
export SPACES_PREFIX=prod
./scripts/backup_stack_to_spaces.sh
```

## 4) Migrate Typebot DB

```bash
cd /opt/taskdun/taskdun_mvp/deploy
./scripts/migrate_typebot_to_managed_pg.sh
```

Health:

```bash
curl -s -o /dev/null -w "builder=%{http_code}\n" https://typebot.taskdun.com.br
curl -s -o /dev/null -w "viewer=%{http_code}\n" https://bot.taskdun.com.br
```

## 5) Migrate Chatwoot DB

```bash
cd /opt/taskdun/taskdun_mvp/deploy
./scripts/migrate_chatwoot_to_managed_pg.sh
```

Health:

```bash
curl -s -o /dev/null -w "tasktalk=%{http_code}\n" https://tasktalk.taskdun.com.br
docker compose --env-file chatwoot.env -f docker-compose.chatwoot.yml -f docker-compose.chatwoot.managed-db.yml ps
```

## 6) Post-migration checks

```bash
curl -s -o /dev/null -w "app=%{http_code}\n" https://app.taskdun.com.br
curl -s -o /dev/null -w "api_health=%{http_code}\n" https://api.taskdun.com.br/api/health/integrations
curl -s -o /dev/null -w "typebot_builder=%{http_code}\n" https://typebot.taskdun.com.br
curl -s -o /dev/null -w "typebot_viewer=%{http_code}\n" https://bot.taskdun.com.br
curl -s -o /dev/null -w "tasktalk=%{http_code}\n" https://tasktalk.taskdun.com.br
```

## Rollback

### Typebot rollback to local DB

1. Restore `deploy/typebot.env` from backup folder created by script.
2. Restart Typebot with base compose:

```bash
cd /opt/taskdun/taskdun_mvp/deploy
docker compose up -d typebot-db typebot-builder typebot-viewer
```

### Chatwoot rollback to local DB

1. Start local Postgres:

```bash
cd /opt/taskdun/taskdun_mvp/deploy
docker compose --env-file chatwoot.env -f docker-compose.chatwoot.yml up -d chatwoot-postgres chatwoot-redis
```

2. Re-run local app stack (without managed override):

```bash
docker compose --env-file chatwoot.env -f docker-compose.chatwoot.yml up -d chatwoot-rails chatwoot-sidekiq
docker compose -f docker-compose.yml restart caddy
```

## Notes

- Managed DB migration touches only **Typebot** and **Chatwoot**.
- Backend core data remains file-based (`backend_data` volume).
- If SMTP is still placeholder in `typebot.env`, keep migration but plan SMTP hardening next.

