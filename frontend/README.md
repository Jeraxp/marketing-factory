# Taskdun Frontend

This frontend is the product interface for the Taskdun marketing factory.

It is where the user moves through the campaign lifecycle:

1. create a campaign
2. answer the deterministic Task Mapping flow
3. wait for orchestration to finish
4. review outputs inside `Taskmedia`
5. approve, launch and analyze the campaign

## Main screens

- [pages/Clients.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Clients.tsx): campaign entrypoint and orchestration flow
- [components/TaskMappingChat.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/components/TaskMappingChat.tsx): deterministic questionnaire and review
- [components/CampaignLoadingScreen.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/components/CampaignLoadingScreen.tsx): orchestration waiting state
- [pages/Taskmedia.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Taskmedia.tsx): review, approval, launch and analytics workspace
- [pages/Taila.tsx](/c:/Users/jeron/Desktop/TASKDUN/taskdun_mvp/frontend/pages/Taila.tsx): support layer only

## Stack

- React 19
- TypeScript
- Vite
- Lucide React

## Running locally

```bash
cd frontend
npm install
cp .env.fillme .env.local
npm run dev
```

Build for production:

```bash
npm run build
```

## Notes

- The main business flow is deterministic-first.
- Taila is positioned as a support experience, not as the campaign intake layer.
- `Taskmedia` is the final decision desk for campaign review, launch and analytics.
