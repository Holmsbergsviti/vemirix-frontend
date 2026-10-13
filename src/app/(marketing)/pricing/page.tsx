import type { Metadata } from "next";
import { ButtonLink, Card, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Vemirix pricing — a free tier for personal repositories, a team plan with continuous scanning, and enterprise deployment options.",
};

const TIERS = [
  {
    name: "Solo",
    price: "Free",
    cadence: "",
    blurb: "For a personal repository or an evaluation.",
    cta: { label: "Start scanning", href: "/register", variant: "secondary" as const },
    features: [
      "1 workspace, 3 repositories",
      "All three scanners",
      "Deterministic risk score",
      "PDF reports",
      "Scan history",
      "Community support",
    ],
    limits: "No AI reasoning layer · manual scans only",
  },
  {
    name: "Team",
    price: "$29",
    cadence: "per developer / month",
    blurb: "For a team that wants the scanner in the loop, not on a shelf.",
    cta: { label: "Start a trial", href: "/register", variant: "primary" as const },
    featured: true,
    features: [
      "Unlimited repositories",
      "AI reasoning: explanations + fix plans",
      "Continuous scanning on push and PR",
      "Diff-aware scans — deltas, not the backlog",
      "Slack and email notifications",
      "Risk trend history and suppressions",
      "Role-based workspace access",
    ],
    limits: "Agentic triage included when it ships",
  },
  {
    name: "Enterprise",
    price: "Talk to us",
    cadence: "",
    blurb: "For organizations with their own compliance surface.",
    cta: { label: "Get in touch", href: "mailto:hello@vemirix.com", variant: "secondary" as const },
    features: [
      "SSO / SAML and fine-grained RBAC",
      "Self-hosted or private-cloud deployment",
      "Bring your own model provider and keys",
      "Audit log export",
      "Authorized dynamic testing programme",
      "Priority support and onboarding",
    ],
    limits: "SOC 2 in progress",
  },
];

const FAQ = [
  {
    q: "Does my source code leave my infrastructure?",
    a: "The repository is cloned into an ephemeral sandbox on the Vemirix worker, scanned, and deleted. Nothing from the checkout is executed. Findings — including a masked snippet of evidence — are stored; the source itself is not retained after the job ends. Self-hosting removes the question entirely and is available on Enterprise.",
  },
  {
    q: "What exactly gets sent to the AI provider?",
    a: "Only what a finding needs to be explained: its title, category, severity, file path, line numbers, and the masked evidence string. Secrets are masked before storage, so the raw credential is never in the payload. If no provider key is configured, the AI layer is simply off and the rest of the product works unchanged.",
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
