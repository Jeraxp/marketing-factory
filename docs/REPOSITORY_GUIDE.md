# Repository Guide

This document helps a new collaborator, technical advisor or investor understand what is intentionally kept in this repository and what is intentionally excluded.

## Included in Git

These folders represent the product core:

- `frontend/`: product interface and user flow
- `backend/`: APIs, orchestration and campaign services
- `prompts/`: prompt assets shared across modules
- `deploy/`: deployment templates and infra helpers
- `scripts/`: maintenance and audit scripts
- `taila-agent/`: support-agent assets

## Excluded from Git

These categories remain local-only:

- runtime data and generated client outputs
- local storage snapshots under backend data folders
- RAG bases and heavy research archives
- legacy experiments and side-feature sandboxes
- backups, archives, videos and temporary binary assets
- environment secrets and plaintext credentials

## Why the repository was cleaned

The original local workspace contains large operational assets that are useful for day-to-day experimentation but inappropriate for the canonical repository because they:

- bloat the repository size
- make first clone slower
- create accidental exposure risk
- reduce clarity when the codebase is reviewed

## Recommended reading order

For a fast understanding of the product:

1. [README.md](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/README.md)
2. [frontend/README.md](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/README.md)
3. [backend/README.md](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/README.md)
4. [frontend/pages/Clients.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Clients.tsx)
5. [frontend/pages/Taskmedia.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Taskmedia.tsx)
6. [backend/src/services/simbiose-orchestrator.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/simbiose-orchestrator.service.js)
7. [backend/src/services/tasklauncher.service.js](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/backend/src/services/tasklauncher.service.js)

## Repository stance

This repository is meant to communicate product seriousness and technical direction:

- deterministic where reliability matters
- AI-assisted where leverage matters
- structured enough to be reviewable by operators and investors
