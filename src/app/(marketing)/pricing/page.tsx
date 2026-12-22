import type { Metadata } from "next";
import { ButtonLink, Card, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Vemirix pricing — a free tier for personal repositories, a team plan with continuous scanning, and enterprise deployment options.",
};

// Paid plans are not on sale yet: every workspace runs the full product during
// early access. List only what the product does today; anything planned says so.
const TIERS = [
  {
    name: "Solo",
    price: "Free",
    cadence: "",
    blurb: "For a personal repository or an evaluation.",
    cta: { label: "Start scanning", href: "/register", variant: "secondary" as const },
    features: [
      "Secrets, git history, dependencies and code analysis",
      "Architecture map with findings pinned to it",
      "Deterministic risk score and risk trend",
      "PDF reports and scan history",
      "Community support",
    ],
    limits: "Free for good, after early access too",
  },
  {
    name: "Team",
    price: "$29",
    cadence: "per developer / month, later",
    blurb: "For a team that wants the scanner in the loop, not on a shelf.",
    cta: { label: "Start free", href: "/register", variant: "primary" as const },
    featured: true,
    features: [
      "AI triage, explanations, fix plans and fix pull requests",
      "Automatic checks on every pull request (GitHub App)",
      "Diff-aware scans: what a branch adds, not the backlog",
      "Daily or weekly scheduled scans",
      "Alerts to Slack, Discord or any webhook",
      "Dismissals, roles and invite links",
      "API keys and MCP for Claude, Cursor and CI",
    ],
    limits: "Early access: free until billing opens. Nothing to cancel.",
  },
  {
    name: "Enterprise",
    price: "Talk to us",
    cadence: "",
    blurb: "For organizations that keep code in-house.",
    cta: { label: "Get in touch", href: "mailto:hello@vemirix.com", variant: "secondary" as const },
    features: [
      "Self-hosted deployment (Docker Compose)",
      "Bring your own model provider and keys, or a local model",
      "Authorized live-site checks on domains you verify",
      "Priority support and onboarding",
    ],
    limits: "Planned, not available yet: SSO / SAML, audit log export. No SOC 2 report yet.",
  },
];

const FAQ = [
  {
    q: "Does my source code leave my infrastructure?",
    a: "The repository is cloned into an ephemeral sandbox on the Vemirix worker, scanned, and deleted. Nothing from the checkout is executed. Findings — including a masked snippet of evidence — are stored; the source itself is not retained after the job ends. See the privacy policy for retention and subprocessors. Self-hosting removes the question entirely and is available on Enterprise.",
  },
  {
    q: "What exactly gets sent to the AI provider?",
    a: "Only in Deep scans and when you press Fix with AI. Deep scans send each finding (title, file, lines, masked evidence) and, for code findings, the AI agent reads excerpts of your source code around them to judge whether they are exploitable. Fix with AI sends the files it needs to change. Credentials are masked in everything the model sees. The provider is the one the workspace is configured with (Anthropic or OpenAI), or a local model you run yourself, in which case nothing leaves your network. Quick and Standard scans send nothing to any AI provider.",
  },
  {
    q: "Is the risk score comparable between repositories?",
    a: "Within reason. It is deterministic and uses the same weights everywhere, so it is directly comparable across scans of the same repository, which is what it is designed for. Across two different repositories it is indicative rather than exact — a small service and a monolith have different denominators.",
  },
  {
    q: "What happens when a scan finds nothing?",
    a: "You get a score of 0, a Minimal label, and a report that says so. That is a legitimate outcome and it is worth having on the record.",
  },
  {
    q: "Which languages do you support?",
    a: "Secrets and dependencies: Python, JavaScript/TypeScript, Go, Ruby, Java, PHP, Rust and C#. Static analysis: Python, JavaScript/TypeScript, Go, Java, Ruby, PHP and C#. Rust, Kotlin, Swift and C/C++ code is not analysed yet, and a scan that contains them says so rather than reporting a clean result.",
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <header className="mx-auto max-w-2xl text-center">
        <Chip tone="iris">Pricing</Chip>
        <h1 className="mt-5 text-[clamp(2rem,4.5vw,2.9rem)] font-semibold tracking-[-0.03em] text-fog-100">
          Priced per developer, not per finding
        </h1>
        <p className="mt-5 text-[16px] leading-relaxed text-fog-300">
          Charging by alert volume rewards a scanner for being noisy. We would
          rather be paid for being right.
        </p>
        <p className="mt-4 text-[14px] text-fog-400">
          Early access: paid plans are not on sale yet, and every workspace gets
          the full product free.
        </p>
      </header>

      <div className="mt-14 grid gap-5 lg:grid-cols-3">
        {TIERS.map((t) => (
          <Card
            key={t.name}
            className={
              t.featured
                ? "relative flex flex-col border-iris-700/50 bg-[color-mix(in_srgb,var(--color-iris-500)_7%,var(--color-ink-900))] p-6"
                : "relative flex flex-col p-6"
            }
          >
            {t.featured && (
              <span className="absolute -top-2.5 left-6 rounded-full bg-iris-500 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
                Most teams
              </span>
            )}

            <h2 className="text-[15px] font-semibold text-fog-100">{t.name}</h2>
            <p className="mt-1 text-[13.5px] text-fog-400">{t.blurb}</p>

            <div className="mt-5 flex items-baseline gap-2">
              <span className="text-[34px] font-semibold leading-none tracking-tight text-fog-100">
                {t.price}
              </span>
              {t.cadence && (
                <span className="text-[13px] text-fog-500">{t.cadence}</span>
              )}
            </div>

            <ButtonLink
              href={t.cta.href}
              variant={t.cta.variant}
              className="mt-6 w-full"
              external={t.cta.href.startsWith("mailto:")}
            >
              {t.cta.label}
            </ButtonLink>

            <ul className="mt-6 flex-1 space-y-2.5">
              {t.features.map((f) => (
                <li key={f} className="flex gap-2.5 text-[13.5px] leading-relaxed text-fog-300">
                  <Icon.Check
                    width={16}
                    height={16}
                    className="mt-0.5 shrink-0 text-[var(--color-sev-pass)]"
                  />
                  {f}
                </li>
              ))}
            </ul>

            <p className="mt-5 border-t border-ink-800 pt-4 text-[12.5px] text-fog-500">
              {t.limits}
            </p>
          </Card>
        ))}
      </div>

      <section className="mx-auto mt-20 max-w-3xl">
        <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-[-0.025em] text-fog-100">
          Questions worth asking before you connect a repo
        </h2>
        <dl className="mt-8 divide-y divide-ink-850 border-y border-ink-850">
          {FAQ.map((f) => (
            <div key={f.q} className="py-6">
              <dt className="text-[15px] font-medium text-fog-100">{f.q}</dt>
              <dd className="mt-2.5 text-[14.5px] leading-relaxed text-fog-400">
                {f.a}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
