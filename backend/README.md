# Taskdun Backend

This backend concentrates the orchestration and operational logic of the Taskdun product.

## Responsibilities

- authentication and client management
- deterministic campaign orchestration
- `P.E.N.S.E.` and campaign asset generation flow
- storage and persistence services
- Meta launch preview and campaign publishing
- post-launch analytics and reporting

## Main folders

- `src/routes/`: HTTP API routes
- `src/services/`: orchestration and business logic
- `src/config/`: provider, RAG and infra configs
- `src/prompts/`: backend prompt definitions
- `scripts/`: operational and testing helpers

## Key files

- [src/server.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/server.js)
- [src/routes/orchestrator.routes.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/routes/orchestrator.routes.js)
- [src/routes/meta.routes.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/routes/meta.routes.js)
- [src/services/simbiose-orchestrator.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/simbiose-orchestrator.service.js)
- [src/services/tasklauncher.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/tasklauncher.service.js)
- [src/services/meta-ads.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/meta-ads.service.js)

## Running locally

```bash
cd backend
npm install
cp .env.template .env
npm start
```

Useful commands:

```bash
npm run meta:sync
npm run preview:task-pages
npm run test:orquestracao
```

## Notes

- Local runtime data is intentionally excluded from Git.
- Environment templates are committed; real secrets are not.
- The backend is designed to support deterministic flow first, with AI layers enhancing strategy, launch and analytics.
