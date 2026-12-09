import { Card, CardHeader, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { cx } from "@/lib/format";
import type { ExecutiveSummary, FixPlan, FixPriority, ScanMode } from "@/lib/api/types";

/**
 * The AI layer's output for one scan: the executive summary and the fix plan.
 *
 * Model output that reasoned over repository content is attacker-influenced
 * text, so it is rendered as plain text only: React escapes it, and nothing
 * here interprets it as markup or links.
 */

function AiChip() {
  return (
    <Chip tone="iris">
      <Icon.Sparkles width={11} height={11} />
      AI
    </Chip>
  );
}

export function ExecutiveSummaryCard({
  summary,
  mode,
}: {
  summary: ExecutiveSummary | null | undefined;
  mode: ScanMode;
}) {
  return (
    <Card>
      <CardHeader
        title="Executive summary"
        action={<AiChip />}
      />
      <div className="space-y-5 p-5">
        {summary ? (
          <>
            <p className="break-words text-[14px] leading-relaxed text-fog-200">
              {summary.overview}
            </p>
            <SummaryList title="Top risks" items={summary.top_risks} tone="risk" />
            <SummaryList
              title="Fix before the next deploy"
              items={summary.immediate_actions}
              tone="action"
            />
            <SummaryList title="Done well" items={summary.positive_notes} tone="pass" />
          </>
        ) : (
          <p className="text-[13.5px] leading-relaxed text-fog-400">
            {mode === "deep"
              ? "No AI summary for this scan. AI is not set up on the server."
              : "Run a Deep scan to get an AI summary and fix plan."}
          </p>
        )}
      </div>
    </Card>
  );
}

function SummaryList({
  title,
  items,
  tone,
}: {
  title: string;
  items: string[];
  tone: "risk" | "action" | "pass";
}) {
  if (items.length === 0) return null;
  const dot = {
    risk: "bg-[var(--color-sev-high)]",
    action: "bg-iris-400",
    pass: "bg-[var(--color-sev-pass)]",
  }[tone];
  return (
    <div>
      <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-fog-500">
        {title}
      </h3>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-fog-300">
            <span className={cx("mt-[7px] size-1.5 shrink-0 rounded-full", dot)} />
            <span className="min-w-0 break-words">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PRIORITY_LABEL: Record<FixPriority, string> = {
  immediate: "Now",
  short_term: "Soon",
  long_term: "Later",
};

export function FixPlanCard({
  plan,
  onOpenFinding,
}: {
  plan: FixPlan;
  /** Open the finding a step covers, by its title; plain text when absent. */
  onOpenFinding?: (title: string) => boolean;
}) {
  if (plan.steps.length === 0) return null;
  const steps = [...plan.steps].sort((a, b) => a.order - b.order);
  return (
    <Card>
      <CardHeader title="Fix plan" subtitle={plan.summary} action={<AiChip />} />
      <ol className="divide-y divide-ink-850">
        {steps.map((step, i) => (
          <li key={`${step.order}-${i}`} className="flex gap-4 px-5 py-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink-800 font-mono text-[12px] text-fog-300">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-medium text-fog-100">{step.title}</p>
                <Chip tone={step.priority === "immediate" ? "iris" : "neutral"}>
                  {PRIORITY_LABEL[step.priority] ?? step.priority}
                </Chip>
              </div>
              <p className="break-words text-[13.5px] leading-relaxed text-fog-300">
                {step.action}
              </p>
              {step.verification && (
                <p className="flex items-start gap-1.5 break-words text-[12.5px] leading-relaxed text-fog-500">
                  <Icon.Check width={13} height={13} className="mt-0.5 shrink-0" />
                  {step.verification}
                </p>
              )}
              {step.finding_titles.length > 0 &&
                (onOpenFinding ? (
                  <p className="flex flex-wrap items-center gap-1.5 text-[12px] text-fog-500">
                    Covers:
                    {step.finding_titles.map((t) => (
                      <button
                        key={t}
                        onClick={() => onOpenFinding(t)}
                        className="rounded-md border border-ink-750 bg-ink-850 px-1.5 py-0.5 text-left text-fog-300 transition-colors hover:border-iris-500/60 hover:text-fog-100"
                      >
                        {t}
                      </button>
                    ))}
                  </p>
                ) : (
                  <p className="break-words text-[12px] text-fog-500">
                    Covers: {step.finding_titles.join(" · ")}
                  </p>
                ))}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
