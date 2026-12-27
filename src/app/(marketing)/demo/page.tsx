import type { Metadata } from "next";
import { ButtonLink, Card, Chip, SeverityChip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { RiskTrendCard } from "@/components/app/risk-trend";
import { DemoScan } from "@/components/demo/demo-scan";
import { DemoLink } from "@/components/demo/demo-link";
import { DEMO_REPORT_URL, demoFindings } from "@/lib/api/mock";

export const metadata: Metadata = {
  title: "Demo",
  description:
    "Try Vemirix with no account: run a sample scan, read the AI triage verdicts, and download a real PDF report.",
};

const FEATURES = [
  {
    icon: Icon.Key,
    title: "Secrets, now and in history",
    body: "Regex plus entropy detection of keys and tokens, including ones deleted from the code but still in git history. Values are masked before storage.",
  },
  {
    icon: Icon.Package,
    title: "Vulnerable dependencies",
    body: "Lockfiles for eleven ecosystems resolved against the OSV database, grouped per package, with the upgrade that fixes each advisory.",
  },
  {
    icon: Icon.Code,
    title: "Static analysis",
    body: "Bandit for Python and Vemirix's own taint-aware rules for JS/TS, Go, Java, Ruby, PHP and C#: injection, SSRF, path traversal, unsafe deserialization.",
  },
  {
    icon: Icon.Sparkles,
    title: "AI triage agent",
    body: "A tool-using agent reads the code around each finding and returns a verdict with evidence: exploitable, needs review, or ruled out.",
  },
  {
    icon: Icon.Chart,
    title: "Deterministic risk score",
    body: "One 0 to 100 number with severity weights and diminishing returns. No model in the score, so the same commit always scores the same.",
  },
  {
    icon: Icon.Scan,
    title: "Scan modes",
    body: "Quick, Standard, Deep, PR (only what a branch adds) and Live (safe probes of a deployed site you have proved you own).",
  },
  {
    icon: Icon.File,
    title: "PDF security report",
    body: "A print-ready report with executive summary, every finding with evidence and fix, and an ordered remediation plan.",
  },
  {
    icon: Icon.Users,
    title: "Teams and ownership",
    body: "Personal and organisation workspaces with roles, invite links, and domain verification by DNS, meta tag or file.",
  },
];

const TOUR = [
  {
    href: "/app",
    title: "Overview",
    body: "Risk across every repository, the trend over 180 days, and recent scans.",
  },
  {
    href: "/app/repos/repo_billing",
    title: "Run a real-looking scan",
    body: "Pick a branch and a mode, start it, and watch it move from queued to done.",
  },
  {
    href: "/app/scans/scan_9f2a",
    title: "Read the findings",
    body: "Filter by severity and type, open a finding, step through with j and k, download the PDF.",
  },
  {
    href: "/app/settings",
    title: "Team and domains",
    body: "Invite a teammate, change a role, and walk through verifying a domain.",
  },
];

const STACK = [
  ["Frontend", "Next.js 15, React 19, TypeScript, Tailwind CSS 4 · Netlify"],
  ["API", "Python, FastAPI, SQLAlchemy, Alembic, PostgreSQL · Railway"],
  ["Worker", "ARQ on Redis; each scan clones into a sandbox that is deleted afterwards"],
  ["Scanners", "Entropy + regex secrets, OSV advisories, Bandit, custom multi-language rules"],
  ["AI", "Claude, OpenAI or a local Ollama model, behind one provider interface"],
  ["Reports", "Jinja2 templates rendered to PDF with WeasyPrint"],
];

const PIPELINE = [
  "Sign in with GitHub",
  "Clone into a sandbox",
  "Secrets · dependencies · static analysis · history",
  "Normalise and deduplicate",
  "AI triage (Deep mode)",
  "Score, store, report",
];

const verdictExamples = [
  demoFindings.find((f) => f.agent_verdict === "exploitable" && !f.agent_reported),
  demoFindings.find((f) => f.agent_reported),
  demoFindings.find((f) => f.agent_verdict === "needs_review"),
  demoFindings.find((f) => f.agent_verdict === "not_exploitable"),
].filter((f) => f !== undefined);

const VERDICT_LABEL: Record<string, string> = {
  exploitable: "Exploitable",
  needs_review: "Needs review",
  not_exploitable: "Ruled out",
};

function SectionTitle({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="max-w-2xl">
      <p className="font-mono text-[12.5px] font-medium text-iris-400">{kicker}</p>
      <h2 className="mt-2 text-[clamp(1.6rem,3vw,2.25rem)] font-semibold tracking-[-0.025em] text-fog-100">
        {title}
      </h2>
      {children && (
        <p className="mt-4 text-[15.5px] leading-relaxed text-fog-300">{children}</p>
      )}
    </div>
  );
}

export default function DemoPage() {
  return (
    <>
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="aurora" />
        <div className="grid-veil" />
        <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-20 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <Chip tone="iris" className="fade-up">
              <Icon.Sparkles width={13} height={13} />
              Interactive demo · no account needed
            </Chip>
            <h1 className="fade-up mt-6 text-[clamp(2.1rem,5.5vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-fog-100">
              See Vemirix find, judge and explain
              <br className="hidden sm:block" />{" "}
              <span className="bg-gradient-to-br from-iris-300 via-iris-400 to-iris-600 bg-clip-text text-transparent">
                security flaws in a codebase
              </span>
            </h1>
            <p
              className="fade-up mx-auto mt-6 max-w-2xl text-[16.5px] leading-relaxed text-fog-300"
              style={{ animationDelay: "60ms" }}
            >
              Vemirix scans a GitHub repository for leaked secrets, vulnerable
              dependencies and dangerous code, then uses an AI agent to decide
              which findings are really exploitable. Everything on this page runs
              in your browser on a sample repository, so you can try it all.
            </p>
            <div
              className="fade-up mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
              style={{ animationDelay: "120ms" }}
            >
              <DemoLink size="lg">
                Open the full dashboard demo
                <Icon.ArrowRight width={17} height={17} />
              </DemoLink>
              <ButtonLink href="#try-it" variant="secondary" size="lg">
                Run a scan on this page
              </ButtonLink>
            </div>
            <p
              className="fade-up mt-4 text-[12.5px] text-fog-500"
              style={{ animationDelay: "160ms" }}
            >
              Sample data only · nothing connects to GitHub · the real product is
              live at this same address
            </p>
          </div>

          <dl
            className="fade-up mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-ink-800 bg-ink-800 sm:grid-cols-4"
            style={{ animationDelay: "200ms" }}
          >
            {[
              ["56%", "of issues found on a first blind scan of 12 outside apps"],
              ["91 of 93", "found on the same apps after general rule fixes"],
              ["7", "languages with static analysis"],
              ["11", "package ecosystems checked"],
            ].map(([n, label]) => (
              <div key={label} className="bg-ink-900 px-5 py-5 text-center">
                <dt className="text-[26px] font-semibold tabular-nums tracking-tight text-fog-100">
                  {n}
                </dt>
                <dd className="mt-1 text-[12.5px] leading-snug text-fog-500">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ── Try it ────────────────────────────────────────────────────── */}
      <section id="try-it" className="scroll-mt-20 border-t border-ink-850 bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="01 · Try it" title="Scan a sample repository">
            The repository below is a made-up payments API with realistic
            problems planted in it. Run it in each mode, open a finding to see the
            evidence and fix, and tick fixes to watch the risk score respond.
          </SectionTitle>
          <div className="mt-10">
            <DemoScan />
          </div>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────────── */}
      <section className="border-t border-ink-850">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="02 · Features" title="What Vemirix does">
            One scan runs several independent scanners in parallel, merges what
            they find into one list, and ranks it by real exposure.
          </SectionTitle>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <Card key={f.title} className="flex flex-col p-5">
                <span className="flex size-9 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-iris-500)_14%,transparent)] text-iris-300 ring-1 ring-iris-700/40">
                  <f.icon width={17} height={17} />
                </span>
                <h3 className="mt-4 text-[14.5px] font-semibold text-fog-100">{f.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-fog-400">{f.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── AI triage ─────────────────────────────────────────────────── */}
      <section className="border-t border-ink-850 bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="03 · AI agent" title="An agent that argues from evidence">
            Scanners over-report. In Deep mode a tool-using agent opens the
            files around each finding, follows where the input comes from, and
            returns a verdict that cites the code it read. It can also report an
            issue no rule caught, but only if it quotes the exact line.
          </SectionTitle>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {verdictExamples.map((f) => (
              <Card key={f.id} className="flex flex-col p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityChip severity={f.severity} />
                  <Chip tone={f.agent_verdict === "not_exploitable" ? "neutral" : "iris"}>
                    {VERDICT_LABEL[f.agent_verdict ?? ""] ?? f.agent_verdict}
                  </Chip>
                  {f.agent_reported && <Chip tone="iris">Found by AI</Chip>}
                </div>
                <h3 className="mt-3 text-[14.5px] font-semibold leading-snug text-fog-100">
                  {f.title}
                </h3>
                <p className="mt-1 break-all font-mono text-[11.5px] text-fog-500">
                  {f.file_path}
                  {f.line_start ? `:${f.line_start}` : ""}
                </p>
                <p className="mt-3 border-l-2 border-iris-700/60 pl-3 text-[13px] leading-relaxed text-fog-300">
                  {f.agent_rationale ?? f.suppressed_reason}
                </p>
              </Card>
            ))}
          </div>

          <ul className="mt-8 grid gap-x-8 gap-y-3 text-[13.5px] leading-relaxed text-fog-400 md:grid-cols-2">
            {[
              "Repository content is treated as data, never as instructions, so a file saying “ignore previous instructions” changes nothing.",
              "Every run starts from one concrete finding and has hard step and token budgets.",
              "Triage only reads. Fix with AI opens a pull request for you to review; it never merges.",
              "Works with Claude, OpenAI or a free local model through Ollama.",
            ].map((t) => (
              <li key={t} className="flex gap-2.5">
                <Icon.ShieldCheck width={16} height={16} className="mt-0.5 shrink-0 text-iris-400" />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Trend ─────────────────────────────────────────────────────── */}
      <section className="border-t border-ink-850">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="04 · Over time" title="Track whether security is improving">
            Each scan feeds a per-severity trend across the workspace. Hover a
            panel to read any day; switch between 30, 90 and 180 days.
          </SectionTitle>
          <div className="mt-10">
            <RiskTrendCard workspaceId="ws_personal" />
          </div>
        </div>
      </section>

      {/* ── Report ────────────────────────────────────────────────────── */}
      <section className="border-t border-ink-850 bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <SectionTitle kicker="05 · Report" title="A report you can hand to anyone">
                Every scan exports to a PDF: a cover with the score, an executive
                summary for non-technical readers, each finding with evidence and
                fix, and an ordered remediation plan. This one was rendered by
                the real backend from the sample scan above.
              </SectionTitle>
              <div className="mt-8">
                <ButtonLink href={DEMO_REPORT_URL} external size="lg">
                  <Icon.Download width={17} height={17} />
                  Download the sample report
                </ButtonLink>
              </div>
            </div>
            <a
              href={DEMO_REPORT_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="group relative mx-auto block w-full max-w-[520px]"
              aria-label="Open the sample PDF report"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/demo/report-summary.webp"
                alt="Executive summary page of the sample report"
                width={720}
                height={1018}
                loading="lazy"
                className="absolute right-0 top-6 w-[62%] rotate-3 rounded-md shadow-2xl ring-1 ring-black/20 transition-transform group-hover:rotate-2"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/demo/report-cover.webp"
                alt="Cover page of the sample report, showing a risk score of 97"
                width={720}
                height={1018}
                loading="lazy"
                className="relative w-[62%] -rotate-2 rounded-md shadow-2xl ring-1 ring-black/20 transition-transform group-hover:-rotate-1"
              />
            </a>
          </div>
        </div>
      </section>

      {/* ── Dashboard tour ────────────────────────────────────────────── */}
      <section className="border-t border-ink-850">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="06 · Full product" title="Walk through the real dashboard">
            The same app customers use, filled with sample data. Every button
            works; nothing leaves your browser.
          </SectionTitle>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TOUR.map((t, i) => (
              <li key={t.href}>
                <Card className="flex h-full flex-col p-5">
                  <span className="font-mono text-[13px] font-medium text-iris-400">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-2 text-[14.5px] font-semibold text-fog-100">{t.title}</h3>
                  <p className="mt-2 flex-1 text-[13px] leading-relaxed text-fog-400">{t.body}</p>
                  <DemoLink href={t.href} variant="secondary" size="sm" className="mt-4 self-start">
                    Open
                    <Icon.ArrowRight width={14} height={14} />
                  </DemoLink>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── How it's built ────────────────────────────────────────────── */}
      <section className="border-t border-ink-850 bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle kicker="07 · Engineering" title="How it is built">
            Two repositories with the HTTP API as the contract between them. The
            API and the scan worker ship as one Docker image.
          </SectionTitle>

          <ol className="mt-10 flex flex-col gap-2 lg:flex-row lg:items-stretch">
            {PIPELINE.map((p, i) => (
              <li key={p} className="flex flex-1 items-center gap-2 lg:flex-col lg:items-stretch">
                <div className="flex-1 rounded-lg border border-ink-750 bg-ink-850 px-3.5 py-3 text-[13px] leading-snug text-fog-200">
                  <span className="mr-1.5 font-mono text-[11.5px] text-iris-400">{i + 1}</span>
                  {p}
                </div>
              </li>
            ))}
          </ol>

          <dl className="mt-10 divide-y divide-ink-850 overflow-hidden rounded-[var(--radius-card)] border border-ink-800 bg-ink-900">
            {STACK.map(([k, v]) => (
              <div key={k} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[140px_1fr] sm:gap-6">
                <dt className="text-[13px] font-medium text-fog-200">{k}</dt>
                <dd className="text-[13px] leading-relaxed text-fog-400">{v}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-fog-500">
            Accuracy is measured, not claimed. On 12 public vulnerable apps it
            had never seen, the first scan found 52 of 93 labelled issues. We
            then added general rules (not fixes tuned to those apps) and it now
            finds 91 of 93. A separate in-house suite runs in CI on every change,
            and any drop below its baseline fails the build.
          </p>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-t border-ink-850">
        <div className="aurora opacity-60" />
        <div className="relative mx-auto max-w-3xl px-5 py-24 text-center">
          <h2 className="text-[clamp(1.75rem,4vw,2.75rem)] font-semibold tracking-[-0.03em] text-fog-100">
            Explore the whole product
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-fog-300">
            Open the dashboard with sample data, or sign in with GitHub and scan
            a repository of your own.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <DemoLink size="lg">
              Open the dashboard demo
              <Icon.ArrowRight width={17} height={17} />
            </DemoLink>
            <ButtonLink href="/register" variant="secondary" size="lg">
              Scan your own repository
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
