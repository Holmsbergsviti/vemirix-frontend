# AGENTS.md

Guide for AI coding agents (Claude Code, Codex, Cursor, ...) working in this
repository. Humans: see README.md.

## What this is

Next.js 15 (App Router) + React 19 + Tailwind 4 web app for Vemirix: the
marketing site (`src/app/(marketing)/`) and the dashboard (`src/app/app/`).
It talks to the FastAPI backend in the separate `vemirix-backend` repo over
HTTP (`NEXT_PUBLIC_API_BASE_URL`).

## Setup and checks

```bash
npm ci            # Node 22
npm run lint
npm run typecheck
npm run build
npm run dev       # demo data by default; NEXT_PUBLIC_DEMO_MODE=false for a real API
```

CI runs lint, typecheck and build. All must pass before merging.

## Rules

- **API calls** go through `src/lib/api/` (`request()` in `client.ts`). Every
  endpoint must also work in demo mode: serve it from fixtures when `isDemo()`
  is true. Use `isDemo()` / `useDemo()` (`src/lib/demo.ts`), never the build
  constant `DEMO_MODE` directly.
- **Types** mirror backend responses in `src/lib/api/types.ts`; change them in
  the same breath as the backend response shape.
- **401 means signed out.** An expired GitHub grant is 403 with
  `error === "github_reauth_required"` (`ApiError.code`), and must not sign the
  user out.
- **User-visible change?** Add an entry at the top of `src/lib/changelog.ts`,
  in plain user-facing words.
- Reuse `src/components/ui/primitives.tsx` (Button, Card, Chip, Field, ...) and
  `Icon` rather than new one-off styles. Destructive actions confirm via
  `useConfirm()`.
- Data loading: `useAsync` (`src/lib/use-async.ts`), not a data library.

## Map

| Path | What |
|---|---|
| `src/app/app/` | dashboard pages (repos, scans, agent, usage, settings) |
| `src/components/app/` | dashboard components and settings cards |
| `src/lib/api/endpoints.ts` | the API surface + demo state machine |
| `src/lib/api/agent-keys.ts` | API keys for outside AI agents (MCP) |
| `src/lib/api/mock.ts` | demo fixtures |
