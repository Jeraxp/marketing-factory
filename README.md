# Taskdun Marketing Factory

Taskdun is an AI-powered marketing factory built to help micro, small and mid-sized businesses turn strategic input into launch-ready campaigns.

The product combines deterministic onboarding, AI orchestration and a review-and-launch workspace so a business can move from briefing to campaign approval with much less cost and friction than a traditional marketing operation.

## Product summary

Taskdun is organized around a simple operating flow:

1. The client answers the deterministic Task Mapping questionnaire.
2. The orchestration layer generates strategic and creative outputs.
3. The campaign is reviewed inside `Taskmedia`.
4. The client approves, launches and later analyzes campaign performance.

Core strategic pillars:

- Deterministic Task Mapping as the campaign intake layer
- `P.E.N.S.E.` as the campaign source of truth
- Brand and visual identity generation
- Landing pages, chatbot flows, copy and creatives
- `Taskmedia` as the review, launch and analytics hub
- `Launcher` and `Task Analyst` as media execution and insight layers

## Repository structure

This repository contains the core product code and operational modules.

- `frontend/`: React/Vite application and product UX
- `backend/`: API, orchestration, storage and campaign services
- `prompts/`: shared prompt assets used by the system
- `deploy/`: deployment configs and environment templates
- `scripts/`: utility scripts for audits and operational checks
- `taila-agent/`: support-agent module assets

For a more detailed map, see [docs/REPOSITORY_GUIDE.md](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/docs/REPOSITORY_GUIDE.md).

## What is intentionally excluded

Heavy and local-only assets are intentionally kept out of version control so the repository stays clean, portable and safe to share with collaborators and potential investors.

Examples:

- generated client data and outputs
- local storage snapshots
- RAG bases and research archives
- legacy experiments and backups
- temporary logs, archives and environment secrets

## Local setup

### Prerequisites

- Node.js 20+
- npm

### Backend

```bash
cd backend
npm install
cp .env.template .env
npm start
```

### Frontend

```bash
cd frontend
npm install
cp .env.fillme .env.local
npm run dev
```

The frontend usually runs on `http://localhost:5173` or `http://localhost:3001`, depending on local configuration.

## Root convenience scripts

From the repository root:

```bash
npm run dev:backend
npm run dev:frontend
npm run build:frontend
```

## Investor-friendly framing

If this repository is shown in a product diligence or investor conversation, the most important areas to look at are:

- [frontend/pages/Clients.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Clients.tsx)
- [frontend/components/TaskMappingChat.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/components/TaskMappingChat.tsx)
- [frontend/pages/Taskmedia.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Taskmedia.tsx)
- [backend/src/routes/orchestrator.routes.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/routes/orchestrator.routes.js)
- [backend/src/services/simbiose-orchestrator.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/simbiose-orchestrator.service.js)
- [backend/src/services/tasklauncher.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/tasklauncher.service.js)
- [backend/src/services/meta-ads.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/meta-ads.service.js)

These files show the deterministic intake, orchestration, review, launch and analysis chain that defines the product.
