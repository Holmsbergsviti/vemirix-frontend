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

Every call the UI makes corresponds to an endpoint in the backend. The types
here were derived from the Pydantic `*Out` models in
`vemirix-backend/app/api/v1/` — **not** from the prose docs, which had drifted.
Where the two disagreed the code won, and `docs/api.md` was corrected in the
same pass. The differences are worth knowing if you have older code around:

| Old doc said | Actually |
|---|---|
| statuses `pending` → `completed` | `queued` → `running` → `succeeded` \| `failed` \| `cancelled` |
| `/auth/login` returns a token pair | returns `{ user, tokens, is_new }` |
| `/auth/github/authorize` redirects | returns `{ url, state }` as JSON — the client navigates |
| repo field `private` | `is_private` on the response, `private` in the attach body |
| GitHub repos have `owner.login` | no owner object; split it out of `full_name` |
| usage has `by_provider` + cost | flat `by_task` list; no cost field exists |
| scan history = the full scan | a reduced shape without `repo_id`, `mode` or durations |

The mapping lives in three files and nowhere else:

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

**`ScanJob` and `ScanJobSummary` are separate types.** The backend has two
different `ScanJobOut` classes under the same name — the full one in `scans.py`
and a reduced one in `repos.py` that omits `repo_id`, `mode` and the timestamps.
Modelling them separately, rather than making fields optional, means a component
cannot read a duration from an endpoint that never sends one.

**Security headers live in `next.config.ts`.** A CSP limits scripts to this
origin and network calls to this origin plus `NEXT_PUBLIC_API_BASE_URL`. If you
add a third-party script, image host or API, add it there or the browser blocks
it. The API origin is read at build time, like every `NEXT_PUBLIC_*` value.

**Two API-side cleanups are worth making.** `RepoOut` carries no last-scan
information, so the repository list issues one history request per row — a
`last_scan` embed would remove that N+1. And the duplicate `ScanJobOut` name
above invites exactly the bug this codebase just fixed. Both are logged in the
backend's `ROADMAP.md`.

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
- **AI output is rendered as plain text.** The executive summary and fix plan
  arrive as structured JSON (`ScanJob.executive_summary`, `fix_plan`) and are
  rendered by `components/app/ai-summary.tsx` without `dangerouslySetInnerHTML`.
  Model output that reasons over repository content is attacker-influenced
  text; it is never trusted as markup.

---

## Commands

```bash
npm run dev          # dev server
npm run build        # production build
npm run start        # serve the production build
npm run typecheck    # tsc --noEmit
npm run lint         # eslint (next/core-web-vitals + next/typescript)
npm test             # vitest: API client, OAuth state check, trend, helpers
```

## Deployment

### Netlify

Connect the repo in the Netlify dashboard and deploy. `netlify.toml` names the
build command and the Next.js runtime plugin explicitly, so the deploy does not
depend on dashboard state (its header comment explains the 404s that happen
without it). Node is pinned to 22 by `.nvmrc` and `netlify.toml`.

Leaving every `NEXT_PUBLIC_*` variable unset deploys a working public demo off
the fixtures, with no backend attached — a reasonable thing to put in front of
people before the API is public. Two variables are still worth setting:

| Variable | Value | Why |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | your Netlify URL | `metadataBase` for Open Graph tags. Left unset it defaults to `localhost:3000`, so shared links preview against nothing. |
| `NODE_VERSION` | `22` | Belt and braces alongside `.nvmrc`. |

**The trap:** `NEXT_PUBLIC_*` variables are inlined into the bundle at **build
time**, not read at runtime. Changing one in the Netlify UI does nothing until
you trigger a fresh deploy — "Clear cache and deploy site". If a value looks
stale, that is almost always why.

### Going live against the API

1. Set `NEXT_PUBLIC_API_BASE_URL` to the API's origin — no `/api/v1` suffix.
2. Set `NEXT_PUBLIC_DEMO_MODE` to exactly `false`.
3. Redeploy (see the trap above).
4. On the backend, add the Netlify origin to `CORS_ORIGINS` and set
   `FRONTEND_URL`. Without step 4 every request fails in the browser with a
   CORS error while working perfectly from curl — the usual half-hour.

Any Node host works too: `npm run build && npm run start`.

## License

Private — all rights reserved.
