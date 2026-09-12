# Vemirix — Web

The web surface for [Vemirix](https://github.com/Holmsbergsviti/vemirix-backend):
a marketing site and the product dashboard, in one Next.js app.

> **Status:** v1. Marketing pages, auth, workspaces, repository linking, scan
> runs with live polling, findings triage, AI usage and settings — all typed
> against the backend's `/api/v1` contract, with a demo mode that runs the whole
> thing without a backend.

---

## Quickstart

```bash
npm install
npm run dev          # http://localhost:3000
```

That is the whole setup. With no `.env` file the app runs in **demo mode** —
every screen is served from fixtures in `src/lib/api/mock.ts`, including a scan
that walks pending → running → completed so the polling UI is exercised for
real. A banner across the dashboard says so, and nothing touches the network.

### Pointing it at a real backend

```bash
cp .env.example .env.local
```

```ini
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000   # no /api/v1 suffix
NEXT_PUBLIC_DEMO_MODE=false                      # must be exactly "false"
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

The backend already allows `http://localhost:3000` in `CORS_ORIGINS`, so nothing
needs changing on that side for local development. For a deployed frontend, add
its origin to `CORS_ORIGINS` and set `FRONTEND_URL` in the backend's environment.

---

## How this maps to the API

Every call the UI makes corresponds to an endpoint in the backend's
`docs/api.md`. The mapping lives in three files and nowhere else:

| File | Responsibility |
|---|---|
| `src/lib/api/types.ts` | Wire types, mirroring the SQLAlchemy models and the documented response shapes. **Change this first when the backend changes** — everything else is typed off it, so `tsc` will point at each screen that needs updating. |
| `src/lib/api/client.ts` | Fetch wrapper: `/api/v1` prefix, bearer token, one silent refresh on a 401, `{ detail }` → typed `ApiError`. |
| `src/lib/api/endpoints.ts` | One function per endpoint. Also the demo-mode switch — each function either calls the network or answers from fixtures. |

Auth uses the JWT pair the backend issues. The access token is held in
`localStorage` and refreshed silently; `src/lib/api/tokens.ts` documents that
trade-off and what would be needed to move to httpOnly cookies.

---

## Layout

```
src/
├── app/
│   ├── (marketing)/          landing · how-it-works · pricing · security · docs
│   ├── login, register       email/password + GitHub OAuth entry
│   ├── auth/github/callback  OAuth code exchange
│   └── app/                  the dashboard (client-rendered, auth-guarded)
│       ├── page.tsx              workspace overview
│       ├── repos/                list · attach from GitHub · detail + scan history
│       ├── scans/[scanId]/       risk score · summary · findings triage
│       ├── agent/                Phase v3 surface (see below)
│       ├── usage/                AI token spend
│       └── settings/             profile · members · connection
├── components/
│   ├── ui/                   button, card, chips, fields, icons, logo
│   ├── marketing/            nav, footer, hero preview, auth shell
│   └── app/                  shell, risk gauge, severity bar, finding drawer
└── lib/
    ├── api/                  types · client · endpoints · fixtures · tokens
    ├── session.tsx           user + workspaces context
    ├── severity.ts           the single source of truth for severity colour
    └── use-async.ts          minimal data-loading hook
```

Marketing pages are static. The `/app` subtree is client-rendered, because the
backend authenticates with a bearer token in the browser — there is no server
session to read and nothing useful to prerender behind the guard.

---

## Design notes

**Severity colour means one thing.** It is defined once in `src/lib/severity.ts`
and never chosen inline. Every severity also carries a filled dot and a text
label, so the signal survives greyscale and colour-vision deficiency — severity
is exactly the thing a user must not misread.

**`riskLabel()` mirrors `app/ai/risk_score.py::_label` exactly.** If the
backend's bands change, change them here in the same commit.

**The findings drawer, not a route.** Triage is a scanning task — move down a
list, decide, move on. A drawer preserves the list and your position in it;
`j`/`k` move between findings, `Esc` closes.

**No data-fetching library.** `useAsync` is ~40 lines. Adding React Query before
there is a caching problem to solve is weight without payoff — and when that
problem arrives, it is one file to replace.

**No icon package, no font download.** ~25 hand-drawn 24×24 icons and a system
font stack, so the build has no network dependency and the stroke weight is
uniform.

---

## Built for the agent, before the agent

Phase v3 of the roadmap turns the AI layer into a tool-using triage agent. Three
things here are already shaped for it, so wiring it up is additive rather than a
redesign:

- **`Finding.agent_verdict` / `agent_rationale` / `agent_confidence`** are
  optional fields in `types.ts`. The findings table renders a verdict chip when
  they are present and stays silent when they are not — no backend change breaks
  the current UI.
- **`/app/agent`** states the tool interface, the guardrails, and reserves the
  layout the run trace will occupy: plan → act → observe, with the budget spent
  at each step.
- **The executive summary is rendered through `mdInline()`**, which escapes HTML
  before applying a two-rule markdown subset. Model output that reasons over
  repository content is attacker-influenced text; it is never trusted as markup.

---

## Commands

```bash
npm run dev          # dev server
npm run build        # production build
npm run start        # serve the production build
npm run typecheck    # tsc --noEmit
npm run lint         # next lint
```

## Deployment

Vercel: import the repo, set `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_DEMO_MODE`
and `NEXT_PUBLIC_SITE_URL`, deploy. Any Node host works — `npm run build && npm run start`.

Leaving `NEXT_PUBLIC_DEMO_MODE` unset deploys a working public demo with no
backend attached, which is a reasonable thing to put in front of people before
the API is public.

## License

Private — all rights reserved.
