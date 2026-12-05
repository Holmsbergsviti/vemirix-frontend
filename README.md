# Vemirix

**Security findings your team will actually act on.**

Vemirix scans your GitHub repositories for leaked secrets, vulnerable
dependencies and exploitable code, then hands you one risk score, a short list
of what matters, and an AI agent's reasoning for each item. No agent to
install, no wall of alerts to wade through.

![Vemirix dashboard: workspace risk score, open critical findings and risk over time](docs/assets/dashboard-overview.png)

<p align="center">
  <a href="https://github.com/Holmsbergsviti/vemirix-backend/blob/main/docs/assets/vemirix-sample-report.pdf"><b>See a sample PDF report</b></a>
  ·
  <a href="#try-it-in-a-minute"><b>Try the demo locally</b></a>
  ·
  <a href="#for-ai-agents"><b>Connect your AI agent</b></a>
</p>

---

## The problem

Most security scanners optimise for volume. They flag everything, label most
of it "high", and leave developers to work out which three of four hundred
alerts are real. The dashboard gets muted, and the one finding that mattered
goes with it.

Vemirix is built the other way round: **precision first**. Every finding is
deduplicated, ranked by how exploitable it is in *your* code, and carries the
evidence for its own severity.

## What you get

**One number for "how exposed are we?"**
A deterministic 0–100 risk score per repository, weighted by severity and
confidence, with diminishing returns so twenty minor issues never outrank one
live credential. Track it across the whole workspace with a *Risk over time*
chart that shows whether critical and high findings are going down.

**An AI agent that does the first pass of triage.**
In deep mode, Vemirix's triage agent reads the code around each static-analysis
finding and rules it *exploitable*, *needs review* or *not exploitable*, with a
written reason. It also hunts for flaws that rules can't judge. Its answers are
checked before they count: it must quote a real line of your code, it can't
dismiss anything without showing why, and a dismissed finding stays visible so
you can overrule it.

**A fix plan, not just a list.**
Each finding explains why it matters in this codebase and what to do about it.
Deep scans add an executive summary and an ordered fix plan with verification
steps. Export everything as a clean, branded **PDF report** for your team,
auditors or customers.

**Coverage where breaches actually start.**

| | |
|---|---|
| **Secrets** | API keys, tokens and passwords, found by provider patterns and entropy. Values are masked before they are stored or shown to any AI model. |
| **Git history** | Credentials that were "deleted" but still sit in an old commit, readable by every clone and fork. |
| **Dependencies** | Known vulnerabilities from the OSV database across PyPI, npm, Go, RubyGems, Maven, Packagist, crates.io and NuGet, with the upgrade that fixes each one. |
| **Code (SAST)** | Python, JavaScript/TypeScript, Go, Java, Ruby, PHP and C#: SQL and command injection, SSRF, path traversal, XSS, unsafe deserialization, weak crypto and more, followed across files from the request handler to the line that misuses it. |
| **Your live site** | Once you prove you own the domain, a passive check of what your deployment really serves: security headers, cookies, TLS and files that should not be public. |

**A scan for every moment.**

| Mode | When to use it |
|---|---|
| **Quick** | Seconds. Secrets and vulnerable dependencies before a demo or release. |
| **Standard** | Every scanner, including git history and your deployed site. No AI cost. |
| **Deep** | Standard plus the AI triage agent, explanations and a fix plan. |
| **Pull request** | Only the problems a branch *introduces* against its base. A fast gate for code review. |

**Built for teams.**
Workspaces with owners, admins and members, invite links, any-branch scans,
scan history, finding dismissal with a reason (false positive or accepted
risk), and AI usage metering so spend never surprises you.

## For AI agents

Vemirix plugs straight into the tools your developers already use. Add it to
**claude.ai or Claude Desktop** as a custom connector: sign in, pick a
workspace and what the agent may do, done. No key to copy.

Claude Code, Cursor and any other MCP client can connect with a scoped,
revocable workspace API key:

```bash
claude mcp add --transport http vemirix https://<api-host>/mcp --header "Authorization: Bearer vmx_..."
```

Your agent can then run a scan, read the findings and fix the code in the same
session. CI jobs use the same key over a small REST API. Details:
[docs/agents.md](https://github.com/Holmsbergsviti/vemirix-backend/blob/main/docs/agents.md).

## Safe by design

- **Read-only and defensive.** Vemirix reads the repositories you grant and
  never runs exploits against them. Repos are cloned into a temporary directory
  that is deleted when the scan ends.
- **Secrets stay secret.** Credential values are masked before storage and
  before any AI model sees them.
- **Live-site checks need proof of ownership.** Nothing touches a domain until
  your workspace has verified it.
- **AI output is treated as untrusted.** It is rendered as plain text, and the
  triage agent's claims are verified against your actual code.
- **Quality is measured, not promised.** Every scanner change is gated by a
  labelled benchmark in CI, so a release can't quietly get noisier or miss more.

## Try it in a minute

You don't need a backend to see the product. The web app ships with a full
demo mode:

```bash
npm install
npm run dev          # http://localhost:3000
```

Every screen runs from built-in sample data, including a scan that goes from
queued to finished live. Click **Explore the live demo** on the landing page.

---

## For developers

This repo is the Vemirix web app: the marketing site and the product dashboard
(Next.js 15, React 19, Tailwind 4). The API, scanners and AI agent live in
[`vemirix-backend`](https://github.com/Holmsbergsviti/vemirix-backend).

| Read | For |
|---|---|
| [docs/development.md](docs/development.md) | Setup, connecting a real backend, how the UI maps to the API, layout, design notes, deployment |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents working in this repo |

```bash
npm run lint && npm run typecheck && npm test && npm run build   # what CI runs
```

## License

Private — all rights reserved.
