import Link from "next/link";
import { ButtonLink, Card, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { ProductPreview } from "@/components/marketing/product-preview";
import { RiskGauge } from "@/components/app/risk-gauge";

const SCANNERS = [
  {
    icon: Icon.Key,
    name: "Secrets",
    body: "Regex plus Shannon-entropy detection of API keys, tokens and credentials. Evidence is masked before it is stored or sent to any model — the raw value never leaves your repository.",
    detail: "Live keys · high-entropy literals · provider prefixes",
  },
  {
    icon: Icon.Package,
    name: "Dependencies",
    body: "Reads lockfiles and manifests for PyPI, npm, Go, RubyGems, Maven, Packagist, crates.io and NuGet, resolves the installed set, and queries the OSV database for known advisories — with the upgrade that actually resolves each one.",
    detail: "CVE + CVSS · upgrade hints · transitive resolution",
  },
  {
    icon: Icon.Code,
    name: "Static analysis",
    body: "Bandit for Python and Vemirix's own taint-aware rules for JavaScript/TypeScript, Go, Java, Ruby, PHP and C#, with tests and vendored code excluded by default because a finding in a fixture is not a finding.",
    detail: "Injection · SSRF · path traversal · unsafe deserialization",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Connect a repository",
    body: "Sign in with GitHub and attach a repo to a workspace. Vemirix reads only what you grant, and clones into a temporary directory that is deleted when the scan ends.",
  },
  {
    n: "02",
    title: "Run a scan",
    body: "Secrets, git history, dependencies and code analysis run against the checkout, and every scan maps how the app fits together. Results are normalized to one schema and deduplicated by fingerprint, so the same issue found twice is reported once.",
  },
  {
    n: "03",
    title: "Read the score, not the log",
    body: "A deterministic 0–100 risk score with severity weights and diminishing returns — so twenty low-severity findings never outrank one live credential.",
  },
  {
    n: "04",
    title: "Fix, with the reasoning attached",
    body: "Each finding carries why it matters in this codebase, the attack path, and an ordered fix plan with verification steps. Export the whole thing as a PDF.",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="aurora" />
        <div className="grid-veil" />

        <div className="relative mx-auto max-w-6xl px-5 pb-24 pt-20 sm:pt-32">
          <div className="mx-auto max-w-5xl text-center">
            <Chip tone="iris" className="fade-up">
              <Icon.Sparkles width={13} height={13} />
              Live · AI triage and fix pull requests
            </Chip>

            <h1 className="fade-up mt-7 text-[clamp(2.5rem,6.6vw,4.6rem)] font-semibold leading-[1.02] tracking-[-0.045em]">
              <span className="text-sheen">Security findings you can</span>
              <br className="hidden sm:block" />{" "}
              <span className="text-iris-sheen">
                actually act on
              </span>
            </h1>

            <p
              className="fade-up mx-auto mt-7 max-w-2xl text-[17.5px] leading-[1.65] text-fog-400"
              style={{ animationDelay: "60ms" }}
            >
              Vemirix scans your repositories for exposed secrets, vulnerable
              dependencies and dangerous code patterns — then ranks what it finds
              by what is genuinely exploitable in <em>your</em> codebase. One score,
              a short list, and the reasoning behind both.
            </p>

            <div
              className="fade-up mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
              style={{ animationDelay: "120ms" }}
            >
              <ButtonLink href="/register" size="lg">
                Scan your first repository
                <Icon.ArrowRight width={17} height={17} />
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" size="lg">
                Explore the live demo
              </ButtonLink>
            </div>

            <p
              className="fade-up mt-4 text-[12.5px] text-fog-500"
              style={{ animationDelay: "160ms" }}
            >
              Nothing from your code is executed · secrets masked before storage · no agent installed
            </p>
          </div>

          <div className="fade-up mt-20" style={{ animationDelay: "220ms" }}>
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* ── The problem ───────────────────────────────────────────────── */}
      <section className="section-rule bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <div>
              <p className="eyebrow mb-4">Why Vemirix</p>

              <h2 className="text-[clamp(1.6rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-0.035em] text-fog-100">
                A tool developers mute
                <br />
                has already failed
              </h2>
              <p className="mt-5 text-[15.5px] leading-relaxed text-fog-300">
                Most scanners optimize for recall. They emit everything, label it
                all &ldquo;high&rdquo;, and leave a developer to work out which
                three of the four hundred are real. The predictable result is that
                the dashboard gets ignored, and the one finding that mattered goes
                with it.
              </p>
              <p className="mt-4 text-[15.5px] leading-relaxed text-fog-300">
                Vemirix is built the other way round. Precision comes before
                surface area in every release: fewer findings, each one worth
                reading, each one carrying the evidence for its own severity.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="p-5">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-fog-500">
                  Typical scanner
                </p>
                <p className="mt-3 text-[42px] font-semibold leading-none tabular-nums text-fog-400">
                  400+
                </p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-fog-400">
                  undifferentiated alerts on a mid-sized service, most of them
                  test fixtures, vendored code and unreachable paths.
                </p>
              </Card>

              <Card className="border-iris-700/40 bg-[color-mix(in_srgb,var(--color-iris-500)_6%,var(--color-ink-900))] p-5">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-iris-300">
                  Vemirix
                </p>
                <p className="mt-3 text-[42px] font-semibold leading-none tabular-nums text-fog-100">
                  23
                </p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-fog-300">
                  deduplicated findings, ranked, with two flagged as needing
                  action today and the reasoning for why.
                </p>
              </Card>

              <Card className="p-5 sm:col-span-2">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 text-iris-400">
                    <Icon.Sliders />
                  </span>
                  <div>
                    <p className="text-[14px] font-medium text-fog-100">
                      Precision is a dial, not a default
                    </p>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog-400">
                      Aggressive filtering suppresses genuine vulnerabilities along
                      with the noise — the published research on false-positive
                      filtering is unambiguous about that trade. So the threshold
                      is yours to set, per workspace, and every suppression is
                      recorded with a reason.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* ── Scanners ──────────────────────────────────────────────────── */}
      <section className="section-rule">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="max-w-2xl">
            <p className="eyebrow mb-4">Scanners</p>

            <h2 className="text-[clamp(1.6rem,3vw,2.25rem)] font-semibold tracking-[-0.035em] text-fog-100">
              Every scanner, one schema
            </h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-fog-300">
              Every scanner emits the same canonical finding — severity,
              confidence, location, evidence, remediation — so results are
              comparable, deduplicable, and scoreable as one set.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {SCANNERS.map((s) => (
              <Card key={s.name} className="flex flex-col p-6">
                <span className="flex size-10 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-iris-500)_14%,transparent)] text-iris-300 ring-1 ring-iris-700/40">
                  <s.icon width={19} height={19} />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-fog-100">
                  {s.name}
                </h3>
                <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-fog-400">
                  {s.body}
                </p>
                <p className="mt-4 border-t border-ink-800 pt-3 font-mono text-[11.5px] text-fog-500">
                  {s.detail}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ──────────────────────────────────────────────── */}
      <section className="section-rule bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <p className="eyebrow mb-4">How it works</p>

          <h2 className="text-[clamp(1.6rem,3vw,2.25rem)] font-semibold tracking-[-0.035em] text-fog-100">
            From connect to fix plan
          </h2>

          <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <li key={s.n} className="relative">
                <span className="font-mono text-[13px] font-medium text-iris-400">
                  {s.n}
                </span>
                <h3 className="mt-2 text-[15px] font-semibold text-fog-100">
                  {s.title}
                </h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-fog-400">
                  {s.body}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-12">
            <ButtonLink href="/how-it-works" variant="secondary">
              See the full pipeline
              <Icon.ArrowRight width={16} height={16} />
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* ── Risk score ────────────────────────────────────────────────── */}
      <section className="section-rule">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="eyebrow mb-4">Risk score</p>

              <h2 className="text-[clamp(1.6rem,3vw,2.25rem)] font-semibold tracking-[-0.035em] text-fog-100">
                A score that means the same thing every week
              </h2>
              <p className="mt-5 text-[15.5px] leading-relaxed text-fog-300">
                The 0–100 risk score is deterministic. It weights severity,
                scales by scanner confidence, and applies diminishing returns
                within each severity bucket — so a repo does not score worse
                simply for being large.
              </p>
              <p className="mt-4 text-[15.5px] leading-relaxed text-fog-300">
                No model is involved in the number. Run the same commit twice and
                you get the same score, which is what makes it usable as a trend
                line and as a merge gate.
              </p>

              <dl className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 text-[13.5px] sm:grid-cols-3">
                {[
                  ["80–100", "Critical", "var(--color-sev-critical)"],
                  ["60–79", "High", "var(--color-sev-high)"],
                  ["40–59", "Moderate", "var(--color-sev-medium)"],
                  ["20–39", "Low", "var(--color-sev-low)"],
                  ["0–19", "Minimal", "var(--color-sev-pass)"],
                ].map(([range, label, color]) => (
                  <div key={label} className="flex items-center gap-2.5">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: color }}
                    />
                    <div>
                      <dt className="font-medium text-fog-200">{label}</dt>
                      <dd className="font-mono text-[11.5px] tabular-nums text-fog-500">
                        {range}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>

            <Card className="p-8">
              <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-around">
                <div className="text-center">
                  <p className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-fog-500">
                    Before
                  </p>
                  <RiskPreview score={98} />
                </div>
                <Icon.ArrowRight className="rotate-90 text-ink-600 sm:rotate-0" width={22} height={22} />
                <div className="text-center">
                  <p className="mb-3 text-[12px] font-semibold uppercase tracking-wider text-fog-500">
                    After remediation
                  </p>
                  <RiskPreview score={54} />
                </div>
              </div>
              <p className="mt-7 border-t border-ink-800 pt-5 text-center text-[13px] leading-relaxed text-fog-400">
                Movement is attributable: revoking the committed Stripe key and
                closing three of the four injection points took this repository
                from 98 to 54. The score is driven by exposure, not by how many
                findings are outstanding — which is why the key alone was worth
                more than every lint finding combined.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* ── Where it's going ──────────────────────────────────────────── */}
      <section className="section-rule bg-ink-900/40">
        <div className="mx-auto max-w-6xl px-5 py-24">
          <div className="max-w-2xl">
            <Chip tone="iris">
              <Icon.Sparkles width={13} height={13} />
              AI agent
            </Chip>
            <h2 className="mt-5 text-[clamp(1.6rem,3vw,2.25rem)] font-semibold tracking-[-0.035em] text-fog-100">
              An agent that reasons about the findings
            </h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-fog-300">
              In a Deep scan a tool-using triage agent reads the code around each
              finding, checks whether untrusted input actually reaches it, and
              argues its verdict from evidence in the repository — not from the
              model&rsquo;s recollection. It can be wrong, so every verdict comes
              with its reason and you can overrule it.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Triage",
                status: "Available",
                body: "Rank findings by real exploitability in this codebase. The single biggest lever on false-positive rate.",
              },
              {
                title: "Remediation",
                status: "Available",
                body: "Writes the fix, rescans it and opens a pull request. A human always approves the merge.",
              },
              {
                title: "Authorized dynamic testing",
                status: "Gated",
                body: "Testing running systems you own, behind proof of authorization, scope allowlists, per-action approval and an immutable audit log.",
              },
            ].map((c) => (
              <Card key={c.title} className="p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[14.5px] font-semibold text-fog-100">
                    {c.title}
                  </h3>
                  <Chip>{c.status}</Chip>
                </div>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-fog-400">
                  {c.body}
                </p>
              </Card>
            ))}
          </div>

          <p className="mt-8 max-w-2xl text-[13.5px] leading-relaxed text-fog-500">
            Autonomous vulnerability discovery is still weak — the published
            benchmarks put state-of-the-art agents at roughly 18% on proof
            generation. Vemirix aims at the part that works today: adjudicating
            findings you already have.{" "}
            <Link href="/how-it-works#agent" className="text-iris-300 underline underline-offset-4 hover:text-iris-200">
              How we think about that
            </Link>
            .
          </p>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────── */}
      <section className="section-rule overflow-hidden">
        <div className="aurora opacity-60" />
        <div className="relative mx-auto max-w-3xl px-5 py-24 text-center">
          <h2 className="text-[clamp(1.75rem,4vw,2.75rem)] font-semibold tracking-[-0.03em] text-fog-100">
            Find out what is actually in your repository
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-fog-300">
            Connect a repo, run one scan, and read the report. If nothing in it
            surprises you, you have lost ten minutes.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <ButtonLink href="/register" size="lg">
              Start scanning
              <Icon.ArrowRight width={17} height={17} />
            </ButtonLink>
            <ButtonLink href="/docs" variant="secondary" size="lg">
              Read the API docs
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

function RiskPreview({ score }: { score: number }) {
  return <RiskGauge score={score} size={128} />;
}
