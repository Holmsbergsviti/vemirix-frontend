# Vemirix

**Find the security holes in your code before someone else does, and know exactly which ones to fix first.**

Connect a GitHub repository. Minutes later you have one risk score, a short
list of what is really exploitable, a map of how your app fits together with
every problem pinned to the box it lives in, and an AI agent's written reasoning
for each item. No agent to install. No wall of alerts.

![Vemirix overview: risk per repository, what needs you, and recent scans](docs/assets/dashboard-overview.png)

<p align="center">
  <a href="#try-it-in-a-minute"><b>▶ Try the full demo in one command</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Holmsbergsviti/vemirix-backend/blob/main/docs/assets/vemirix-sample-report.pdf"><b>📄 See a sample PDF report</b></a>
  &nbsp;·&nbsp;
  <a href="#works-with-your-ai-agent"><b>🤖 Connect Claude, Cursor or CI</b></a>
</p>

---

## Why Vemirix

Most scanners flag everything, call most of it "high", and leave your team to
work out which three of four hundred alerts are real. The dashboard gets muted,
and the one finding that mattered goes with it.

Vemirix is built the other way round: **precision first.**

- 🎯 **Signal, not noise.** Findings are deduplicated, ranked by how exploitable
  they are in *your* code, and each one carries the evidence for its severity.
  Test keys, fixtures and vendored code are recognised and kept out of the way.
- 🔢 **One number to manage.** A 0–100 risk score per repository that never
  calls a repo "critical" unless a critical finding is open, plus a *Risk over
  time* chart that shows whether you are actually getting safer.
- 🧠 **An AI agent that shows its work.** In deep scans it reads the code around
  each finding and rules it *exploitable*, *needs review* or *not exploitable*,
  with a reason. It must quote a real line of your code, and anything it
  dismisses stays visible so a person can overrule it.
- 🗺️ **A map of your app, with the bugs on it.** Every scan draws your routes,
  services, databases, queues and outside services, and the flow from each
  entry point, then pins every finding to the component it lives in.

## A look inside

### Every scan opens on what to fix first

![Scan overview: risk, what to fix first, and counts that open the findings behind them](docs/assets/scan-overview.png)

### Work through findings like an inbox

List and detail side by side, grouped by severity, file, type or component.
Move with `j` / `k`, dismiss with a reason, copy a finding as Markdown, open a
GitHub issue for it in one click, hand it to your coding agent with a ready-made
fix prompt, or download what you are looking at as CSV or JSON. A **Findings**
page gathers everything open across all your repositories, and every scan opens
with what is **new and fixed since the last one**.

![Findings tab: grouped list beside the open finding, with export and GitHub issue buttons](docs/assets/scan-findings.png)

### See how your app fits together

The architecture map shows each HTTP route, worker and scheduled job, the
components behind it and everything it talks to. Play a request through the
map step by step. Purple badges mark security issues; red and amber mark logic
bugs, like two requests spending the same balance or a negative amount that
turns a charge into a refund.

![Map tab: the app's architecture with findings pinned to components](docs/assets/scan-map.png)

### Your repositories, your way

Pin the ones you care about to the top, file the rest under groups like
*Payments* or *Platform*, and drag rows into your own order. Sort by risk,
findings or last scan; filter to *Needs attention* or *Never scanned*; select
several to scan, pin or move at once. The layout is shared with your team and
follows you into the sidebar.

![Repositories: pinned, grouped and drag-to-reorder with bulk actions](docs/assets/repositories.png)

## What it finds

| | |
|---|---|
| **Secrets** | API keys, tokens and passwords, by provider patterns and entropy. Masked before they are stored or shown to any AI model, and never included in exports. |
| **Git history** | Credentials that were "deleted" but still sit in an old commit, readable by every clone and fork. |
| **Dependencies** | Known vulnerabilities from OSV across PyPI, npm, Go, RubyGems, Maven, Packagist, crates.io and NuGet, grouped per package with the upgrade that fixes them. |
| **Code** | Python, JavaScript/TypeScript, Go, Java, Ruby, PHP and C#: SQL and command injection, SSRF, path traversal, XSS, missing access checks, unsafe uploads, prototype pollution, weak crypto and more, followed from the request handler to the line that misuses it. |
| **Logic bugs** | Race conditions on balances, negative amounts, lost cents in money rounding, writes inside loops and dead branches, found by reading each method's logic. |
| **Your live site** | Once you prove you own the domain: security headers, cookies, TLS and files that should not be public. |

## A scan for every moment

| Mode | When |
|---|---|
| **Quick** | Seconds. Secrets and vulnerable dependencies before a demo or release. |
| **Standard** | Every scanner, including git history, the architecture map and your deployed site. No AI cost. |
| **Deep** | Standard plus the AI triage agent, explanations, an executive summary and an ordered fix plan. |
| **Pull request** | Only what a branch *introduces* against its base. A fast gate for code review. |

## Built for teams

Workspaces with owners, admins and members, invite links, scans of any branch,
scan history with older / newer stepping, **automatic daily or weekly rescans**, a **signed webhook** (Slack and Discord work as is) for new critical and high findings, dismissals that carry over to future
scans, a branded **PDF report** for auditors and customers, AI usage metering,
and a keyboard-first dashboard: `Ctrl K` jumps to any page, repository or
finding, `g r` goes to Repositories, and `?` shows every shortcut.

## Works with your AI agent

Add Vemirix to **claude.ai or Claude Desktop** as a custom connector: sign in,
pick a workspace and what the agent may do. No key to copy.

Claude Code, Cursor and any other MCP client connect with a scoped, revocable
workspace API key:

```bash
claude mcp add --transport http vemirix https://<api-host>/mcp --header "Authorization: Bearer vmx_..."
```

Your agent can run a scan, read the findings and fix the code in the same
session. CI jobs use the same key over a small REST API. Details:
[docs/agents.md](https://github.com/Holmsbergsviti/vemirix-backend/blob/main/docs/agents.md).

## Safe by design

- **Read-only and defensive.** Vemirix reads the repositories you grant and
  never runs exploits against them. Each clone lives in a temporary folder that
  is deleted when the scan ends.
- **Secrets stay secret.** Credential values are masked before storage, before
  any AI model sees them, and they never leave in an export or a GitHub issue.
- **Live checks need proof of ownership.** Nothing touches a domain until your
  workspace has verified it.
- **AI output is untrusted.** It is shown as plain text, and the agent's claims
  are checked against your actual code.
- **Quality is measured.** Every scanner change is gated by a labelled
  benchmark in CI, so a release can't quietly get noisier or miss more.

## Try it in a minute

You don't need a backend to see the product. The web app ships with a full
demo mode:

```bash
npm install
npm run dev          # http://localhost:3000
```

Every screen runs on built-in sample data, including a scan that goes from
queued to finished live, the architecture map, and dragging repositories
around. Click **Explore the live demo** on the landing page.

---

## For developers

This repo is the Vemirix web app: the marketing site and the dashboard
(Next.js 15, React 19, Tailwind 4). The API, scanners and AI agent live in
[`vemirix-backend`](https://github.com/Holmsbergsviti/vemirix-backend); the
architecture map comes from [`archlens`](https://github.com/Holmsbergsviti/archlens).

| Read | For |
|---|---|
| [docs/development.md](docs/development.md) | Setup, connecting a real backend, how the UI maps to the API, layout, design notes, deployment |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents working in this repo |
| [What's new](src/lib/changelog.ts) | The changelog shown at `/changelog` |

```bash
npm run lint && npm run typecheck && npm test && npm run build   # what CI runs
```

## License

Private — all rights reserved.
