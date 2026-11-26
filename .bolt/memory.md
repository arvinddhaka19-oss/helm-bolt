# Project memory

## Product intent & audience

- Vite + React app with AI-assisted dashboard features
- Includes modules: AI Chat panel, Cmd+K command palette, Smart Insights card, voice node, auto-alerts, and edge-function call paths
- Audience likely operators/analysts using a task/metrics/alert dashboard

## Brand personality & voice

- Not yet inferred

## Visual design & UX direction

- Tabbed interface: at least a "Modules" tab (voice feature) and an "AI Chat" tab
- Cmd+K command palette for quick actions
- Smart Insights presented as a card component
- No automated UI/browser testing in place; manual preview testing recommended

## Decisions, constraints & rationale

- Framework: Vite + React; production build succeeds (~4.4s)
- Backend: Supabase (tables: tasks, alerts, metrics, activity log)
- Edge function exists for chat but is not yet deployed
- No test framework installed; verification done via type check, production build, and bundle smoke test
- Bolt-to-Supabase connection is currently broken, blocking live DB tests and edge-function deployment
- Local `.env` is absent — app cannot connect to Supabase credentials in this environment

## Open questions & assumptions

- Supabase connection needs reconnection via Bolt Supabase panel before data-layer tests and chat function deploy can proceed
- No test framework has been added — unclear if user wants one installed
- Brand/visual design direction not yet specified