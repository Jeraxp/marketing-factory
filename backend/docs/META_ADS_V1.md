# Meta Ads V1 (Taskdun MVP)

Módulo backend para:
- Conectar conta Meta Ads por cliente (`N2/N3` com isolamento já existente).
- Criar e listar campanhas.
- Consultar insights (conta/campanha/adset/ad).
- Salvar memória semântica com `text-embedding-3-small` para estratégia e histórico.
- Indexar base RAG inicial para o agente de campanhas.

## Variáveis de ambiente

```env
META_GRAPH_BASE_URL=https://graph.facebook.com
META_GRAPH_API_VERSION=v24.0
META_TOKEN_ENCRYPTION_KEY=...
META_APP_ID=...
META_APP_SECRET=...
META_OAUTH_REDIRECT_URI=...
META_OAUTH_SCOPES=ads_management,ads_read,business_management
META_EMBEDDING_MODEL=text-embedding-3-small
META_MAX_MEMORY_ITEMS=3000
META_MAX_INSIGHT_ROWS=150000
META_MAX_SYNC_RUNS=300
META_DEFAULT_ADSET_BID_AMOUNT=200
OPENAI_API_KEY=...
```

## Rotas

Todas exigem `Authorization: Bearer <token>` e respeitam acesso por cliente (tenant guard).

- `GET /api/meta/health`
- `GET /api/meta/clients/:clientId/connection`
- `GET /api/meta/clients/:clientId/oauth/url`
- `POST /api/meta/clients/:clientId/oauth/exchange`
- `POST /api/meta/clients/:clientId/connect`
- `DELETE /api/meta/clients/:clientId/connection`
- `GET /api/meta/clients/:clientId/adaccounts?limit=25`
- `GET /api/meta/clients/:clientId/campaigns?adAccountId=...&limit=50`
- `POST /api/meta/clients/:clientId/campaigns`
- `POST /api/meta/clients/:clientId/launch`
- `GET /api/meta/clients/:clientId/insights?...`
- `POST /api/meta/clients/:clientId/insights/sync`
- `GET /api/meta/clients/:clientId/insights/sync-status`
- `GET /api/meta/clients/:clientId/insights/normalized?groupBy=day_campaign`
- `GET /api/meta/clients/:clientId/analyst/report`
- `POST /api/meta/clients/:clientId/memory`
- `GET /api/meta/clients/:clientId/memory?type=...&limit=50`
- `GET /api/meta/clients/:clientId/memory/search?q=...&topK=5&minScore=0.45`
- `POST /api/meta/clients/:clientId/rag`

## Exemplo rápido

### 1) Conectar conta Meta

```http
POST /api/meta/clients/acme-001/connect
Content-Type: application/json

{
  "accessToken": "<meta-long-lived-token>",
  "adAccountId": "123456789012345",
  "businessId": "998877665544332"
}
```

### 2) Criar campanha

```http
POST /api/meta/clients/acme-001/campaigns
Content-Type: application/json

{
  "name": "Lançamento Abril - Tráfego",
  "objective": "OUTCOME_TRAFFIC",
  "status": "PAUSED",
  "specialAdCategories": []
}
```

### 3) Ler insights

```http
GET /api/meta/clients/acme-001/insights?level=campaign&datePreset=last_30d&limit=100
```

### 3.0) Lançamento completo (campaign + adset + ad)

```http
POST /api/meta/clients/acme-001/launch
Content-Type: application/json

{
  "adAccountId": "2170571593713516",
  "campaign": {
    "name": "Lançamento Abril - Tráfego",
    "objective": "OUTCOME_TRAFFIC",
    "status": "PAUSED",
    "specialAdCategories": ["NONE"],
    "isAdsetBudgetSharingEnabled": false
  },
  "adset": {
    "name": "Adset Brasil 25-45",
    "status": "PAUSED",
    "dailyBudget": 5000,
    "bidAmount": 200,
    "optimizationGoal": "LINK_CLICKS",
    "billingEvent": "IMPRESSIONS",
    "targeting": {
      "geo_locations": { "countries": ["BR"] },
      "age_min": 25,
      "age_max": 45
    }
  },
  "ad": {
    "name": "Anúncio 01",
    "status": "PAUSED",
    "objectStorySpec": {
      "page_id": "123456789012345",
      "link_data": {
        "link": "https://www.taskdun.com.br",
        "message": "Descubra como acelerar seu marketing."
      }
    }
  }
}
```

Observação:
- Em alguns ad accounts (incluindo sandbox), a Meta exige valor de lance explícito no adset.  
- Se `adset.bidAmount` não for enviado e `adset.bidStrategy` também não, o backend aplica fallback com `META_DEFAULT_ADSET_BID_AMOUNT` (padrão `200`).

### 3.1) Sincronizar insights normalizados no backend

```http
POST /api/meta/clients/acme-001/insights/sync
Content-Type: application/json

{
  "level": "campaign",
  "datePreset": "last_30d",
  "fetchAll": true,
  "maxPages": 30
}
```

### 3.2) Ler métricas normalizadas para analytics/analista

```http
GET /api/meta/clients/acme-001/insights/normalized?groupBy=day_campaign&since=2026-03-01&until=2026-03-31
```

### 3.3) Gerar relatório do Analista V1

```http
GET /api/meta/clients/acme-001/analyst/report?lookbackDays=7&minSpend=20&minImpressions=1000
```

### 4) Inserir memória de estratégia

```http
POST /api/meta/clients/acme-001/memory
Content-Type: application/json

{
  "type": "strategy_note",
  "source": "planner",
  "text": "Para este cliente, focar tráfego no funil de WhatsApp com criativo de prova social."
}
```

### 5) Indexar base RAG

```http
POST /api/meta/clients/acme-001/rag
Content-Type: application/json

{
  "source": "meta-playbook-v1",
  "documents": [
    {
      "title": "Estratégia de Topo de Funil",
      "text": "..."
    },
    {
      "title": "Checklist de Métricas",
      "text": "..."
    }
  ]
}
```

## Sync em lote (cron/VM)

Comando:

```bash
npm run meta:sync -- --datePreset=last_30d --level=campaign --fetchAll=true --maxPages=30
```

Exemplo com clientes específicos:

```bash
npm run meta:sync -- --clients=client_abc,client_xyz --since=2026-03-01 --until=2026-03-31
```
