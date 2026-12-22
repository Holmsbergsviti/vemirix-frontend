import { RiskGauge } from "@/components/app/risk-gauge";
import { SeverityChip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import type { Severity } from "@/lib/api/types";
import type { ConfidenceBand } from "@/lib/severity";

const ROWS: {
  severity: Severity;
  title: string;
  file: string;
  category: string;
  confidence: ConfidenceBand;
}[] = [
  {
    severity: "critical",
    title: "Stripe live secret key committed to source",
    file: "app/payments/stripe_client.py:14",
    category: "Secrets",
    confidence: "High",
  },
  {
    severity: "high",
    title: "cryptography 41.0.1 — NULL dereference in PKCS7",
    file: "requirements.txt:7",
    category: "Dependencies",
    confidence: "High",
  },
  {
    severity: "high",
    title: "SQL query built by string concatenation",
    file: "app/services/invoice_service.py:132",
    category: "Static analysis",
    confidence: "High",
  },
  {
    severity: "high",
    title: "JWT decoded without signature verification",
    file: "app/core/security.py:204",
    category: "Auth",
    confidence: "Medium",
  },
  {
    severity: "medium",
    title: "CORS allows all origins with credentials enabled",
    file: "app/main.py:47",
    category: "Configuration",
    confidence: "Medium",
  },
];

/**
 * A still of the findings view, used as the hero visual.
 *
 * Deliberately real: the same severity chips, the same gauge, and the same
 * copy the product actually renders. A hero screenshot that flatters the
 * product past what it does is a promise the first session has to break.
 *
 * The confidence column shows bands, because that is what the product shows.
 * It previously showed two-decimal figures (0.97, 0.99, 0.88) that the backend
 * cannot produce — confidence is a three-valued field. Small, but it is the
 * exact failure this comment warns about.
 */
export function ProductPreview() {
  return (
    <div className="glow-frame rounded-2xl">
    <div className="relative overflow-hidden rounded-2xl bg-ink-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_40px_100px_-30px_rgba(0,0,0,0.9)]">
      {/* chrome */}
      <div className="flex items-center gap-2 border-b border-ink-800 bg-ink-850/70 px-4 py-2.5">
        <div className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-ink-700" />
          <span className="size-2.5 rounded-full bg-ink-700" />
          <span className="size-2.5 rounded-full bg-ink-700" />
        </div>
        <div className="ml-2 flex items-center gap-2 truncate font-mono text-[11.5px] text-fog-500">
          <Icon.Repo width={13} height={13} />
          acme/billing-api
          <span className="text-ink-600">/</span>
          <span className="text-fog-400">8c41f0a</span>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[auto_1fr]">
        {/* score panel */}
        <div className="flex items-center gap-5 border-b border-ink-800 px-6 py-5 lg:flex-col lg:items-start lg:border-b-0 lg:border-r lg:py-6">
          <RiskGauge score={98} size={116} />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-[12.5px] lg:w-full">
            <div>
              <dt className="text-fog-500">Findings</dt>
              <dd className="font-medium tabular-nums text-fog-100">11</dd>
            </div>
            <div>
              <dt className="text-fog-500">Critical</dt>
              <dd className="font-medium tabular-nums text-[var(--color-sev-critical)]">2</dd>
            </div>
            <div>
              <dt className="text-fog-500">High</dt>
              <dd className="font-medium tabular-nums text-[var(--color-sev-high)]">3</dd>
            </div>
            <div>
              <dt className="text-fog-500">Duration</dt>
              <dd className="font-medium tabular-nums text-fog-100">3m 04s</dd>
            </div>
          </dl>
        </div>

        {/* findings */}
        <div className="divide-y divide-ink-800">
          {ROWS.map((r) => (
            <div
              key={r.title}
              className="flex items-start gap-3 px-4 py-3 sm:px-5"
            >
              <SeverityChip severity={r.severity} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-fog-100">
                  {r.title}
                </p>
                <p className="mt-0.5 truncate font-mono text-[11.5px] text-fog-500">
                  {r.file}
                </p>
              </div>
              <div className="hidden shrink-0 items-center gap-4 text-[11.5px] text-fog-500 sm:flex">
                <span>{r.category}</span>
                <span>{r.confidence}</span>
              </div>
            </div>
          ))}
          <div className="px-5 py-2.5 text-[12px] text-fog-500">
            + 6 more, ranked below the threshold
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}
