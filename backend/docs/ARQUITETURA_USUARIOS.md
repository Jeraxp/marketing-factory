# Arquitetura de Usuários (Taskdun MVP PRO)

## Objetivo
Definir uma arquitetura **multi-tenant** (por “Agência/Workspace”) que suporte:
- **N1 (Taskdun HQ / Admin)**: gestão global do sistema.
- **N2 (Agência / Taskdunner)**: gestão do próprio workspace e seus clientes.
- **N3 (Cliente final)**: acesso restrito aos outputs do seu cliente.

Essa arquitetura se encaixa no fluxo atual (Taskmapping → Dunner → Taskelangelo → Nexus → Front) e habilita **gating por plano** (limites de clientes/execuções/créditos).

---

## Níveis (N1/N2/N3) e roles reais do sistema

### Mapping de roles (MVP atual)
- **N1** → `admin`
- **N2** → `taskdunner` (owner) e `colaborador` (member)
- **N3** → `client`

O backend **normaliza** roles (`n1`, `n2`, `n3`, `superadmin`, `taskmaster` → role oficial), evitando inconsistência.

---

## Modelo MVP atual (persistência em arquivo)

### 1) User (tenant implícito)
O MVP **ainda não tem Workspace**. O usuário N2 é o “tenant” implícito.
- **Armazenamento**: `backend/data/users/user_<id>.json`
- **Campos relevantes (MVP)**:
  - `id`, `role`, `email`, `password`, `name`
  - `cpf_cnpj`, `phone`, `company_name`
  - `plan`, `clients_limit`, `task_coins`
  - `tasktalk_enabled`, `tasktalk_status`, `tasktalk_account_id`, `tasktalk_notes`
  - `created_at`, `updated_at`
- **JWT** inclui: `id`, `email`, `role`, `company_name`

### 2) Client (cliente atendido)
Representa o cliente final (outputs e histórico).
- **Armazenamento**: `backend/data/clients/<clientId>.json`
- **Campos-chave**:
  - `owner_id` (user N2), `owner_company_name`
  - `client_info` (nome, segmento, contato)
  - `task_mapping`, `outputs` (pense/tvid/chatbot/images)
  - `archived_at`, `metadata.created_at/updated_at`

### 3) Execution / Outputs (atual)
No MVP os outputs ficam dentro do `Client`:
- `outputs.pense`, `outputs.tvid`, `outputs.chatbot`, `outputs.images`
- Imagens em `backend/data/generated-images/<clientId>/`

### 4) Acesso N3 (Client)
Criado via `createClientAccess`:
- User com `role: client`
- Vinculado a `owner_id` (N2) e `client_id` (cliente dono dos outputs)

---

## Isolamento multi-tenant (MVP)
A regra atual é aplicada no `storage.service.js`:
- **Admin** vê tudo
- **N2** vê apenas `owner_id == requester.id` **ou** `owner_company_name == requester.company_name`

Isso já garante isolamento por agência até a criação do Workspace formal.

---

## Gating por plano (regra operacional)

Antes de permitir:
- criar um novo `Client`
- rodar `/api/alcateia/generate-complete`

Validar **entitlements** derivados do billing:
- `clients_limit` (número de clientes ativos)
- `runsMonthlyLimit` (quando habilitado)
- `task_coins` (se monetização for por créditos)

> O billing atual já atualiza `plan`, `clients_limit` e `task_coins` diretamente no usuário.

---

## Evolução para Workspace (próximo estágio)
Quando o MVP estabilizar:
1. Criar entidade **Workspace** (`workspaceId`, `ownerUserId`, `plan`, `entitlements`).
2. Migrar `owner_id` → `workspaceId` nos `Client`.
3. Associar `User.workspaceId` e `role` (`owner` / `member` / `client`).
4. Manter contratos atuais, apenas mudar persistência (Mongo/Cosmos).

---

## Contratos (API) atuais
- `POST /api/auth/register` (cria N2)
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/create-client-access` (cria N3)
- `GET /api/auth/users` (admin/time)
- `POST /api/client/create` (cria Client no tenant)

---

## Checklist de segurança
- JWT obrigatório (`authenticateToken`)
- Role normalizada
- Validação de ownership (`owner_id`/`owner_company_name`) em toda leitura de cliente
- N3 **só** acessa outputs do `client_id` vinculado

