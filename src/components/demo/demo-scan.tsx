"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RiskGauge } from "@/components/app/risk-gauge";
import { SeverityBar } from "@/components/app/bits";
import { FindingDrawer } from "@/components/app/finding-drawer";
import { FindingRow } from "@/components/app/finding-row";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  Segmented,
  Spinner,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { demoFindings, demoRepos } from "@/lib/api/mock";
import type { Finding, Severity } from "@/lib/api/types";
import { cx } from "@/lib/format";
import { SEVERITY_ORDER, riskLabel } from "@/lib/severity";

type Mode = "quick" | "standard" | "deep";

const MODES: { value: Mode; label: string; blurb: string }[] = [
  {
    value: "quick",
    label: "Quick",
    blurb: "Secrets and vulnerable dependencies in the current code. Seconds.",
  },
  {
    value: "standard",
    label: "Standard",
    blurb:
      "Every scanner: secrets, dependencies, static analysis, git history and the deployed site. No AI.",
  },
  {
    value: "deep",
    label: "Deep",
    blurb:
      "Standard plus the AI triage agent: it reads the code around each finding, rules out false alarms, finds what the rules missed and writes a fix plan.",
  },
];

const STAGES: Record<Mode, string[]> = {
  quick: [
    "Cloning into a sandbox (depth 1)",
    "Looking for secrets",
    "Checking dependencies against OSV",
    "Scoring",
  ],
  standard: [
    "Cloning into a sandbox",
    "Looking for secrets",
    "Checking dependencies against OSV",
    "Static analysis",
    "Searching git history for removed secrets",
    "Passive check of the deployed site",
    "Scoring",
  ],
  deep: [
    "Cloning into a sandbox",
    "Looking for secrets",
    "Checking dependencies against OSV",
    "Static analysis",
    "Searching git history for removed secrets",
    "Passive check of the deployed site",
    "AI triage agent reading the code",
    "Writing the summary and fix plan",
    "Scoring",
  ],
};

const STEP_MS = 650;

const repo = demoRepos[0];

/** What each mode would have reported for the same commit. */
function findingsFor(mode: Mode): Finding[] {
  if (mode === "deep") return demoFindings;

  // Without the AI layer: no agent verdicts, no explanations, nothing the agent
  // found on its own, and nothing ruled out.
  const plain = demoFindings
    .filter((f) => !f.agent_reported)
    .map((f) => ({
      ...f,
      ai_explanation: null,
      ai_fix_step: null,
      agent_verdict: null,
      agent_rationale: null,
      suppressed: false,
      suppressed_reason: null,
    }));
  if (mode === "standard") return plain;
  return plain.filter(
    (f) => f.category === "secrets" || f.category === "dependencies",
  );
}

// The same curve as the backend's app/ai/risk_score.py (SCORE_VERSION 2).
const WEIGHT: Record<Severity, number> = {
  critical: 52,
  high: 22,
  medium: 2,
  low: 0.4,
  info: 0.05,
};
const DECAY: Record<Severity, number> = {
  critical: 0.85,
  high: 0.8,
  medium: 0.7,
  low: 0.6,
  info: 0.5,
};

function riskScore(findings: Finding[]): number {
  const buckets: Partial<Record<Severity, number[]>> = {};
  for (const f of findings) {
    if (f.suppressed) continue;
    (buckets[f.severity] ??= []).push(Math.max(0, Math.min(1, f.confidence)));
  }
  let raw = 0;
  for (const [sev, confs] of Object.entries(buckets) as [Severity, number[]][]) {
    confs
      .sort((a, b) => b - a)
      .forEach((c, i) => {
        raw += WEIGHT[sev] * c * DECAY[sev] ** i;
      });
  }
  return Math.max(0, Math.min(100, Math.round(100 * (1 - Math.exp(-raw / 30)))));
}

export function DemoScan() {
  const [mode, setMode] = useState<Mode>("deep");
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [step, setStep] = useState(0);
  const [ranMode, setRanMode] = useState<Mode>("deep");
  const [fixed, setFixed] = useState<Set<string>>(new Set());
  const [showRuledOut, setShowRuledOut] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  function run() {
    if (timer.current) clearInterval(timer.current);
    const stages = STAGES[mode];
    setRanMode(mode);
    setFixed(new Set());
    setOpenIndex(null);
    setShowRuledOut(false);
    setStep(0);
    setPhase("running");
    let i = 0;
    timer.current = setInterval(() => {
      i += 1;
      if (i >= stages.length) {
        if (timer.current) clearInterval(timer.current);
        setPhase("done");
      } else {
        setStep(i);
      }
    }, STEP_MS);
  }

  const all = useMemo(() => findingsFor(ranMode), [ranMode]);
  const open = useMemo(
    () =>
      all
        .filter((f) => !f.suppressed)
        .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
    [all],
  );
  const ruledOut = useMemo(() => all.filter((f) => f.suppressed), [all]);
  const exploitable = open.filter((f) => f.agent_verdict === "exploitable").length;
  const agentFound = open.filter((f) => f.agent_reported).length;
  const visible = useMemo(
    () => (showRuledOut ? [...open, ...ruledOut] : open),
    [open, ruledOut, showRuledOut],
  );

  const remaining = open.filter((f) => !fixed.has(f.id));
  const remainingCounts = {
    critical_count: remaining.filter((f) => f.severity === "critical").length,
    high_count: remaining.filter((f) => f.severity === "high").length,
    medium_count: remaining.filter((f) => f.severity === "medium").length,
    low_count: remaining.filter((f) => f.severity === "low").length,
  };
  const score = riskScore(remaining);
  const startScore = riskScore(open);
  const counts = useMemo(() => {
    const c: Partial<Record<Severity, number>> = {};
    for (const f of remaining) c[f.severity] = (c[f.severity] ?? 0) + 1;
    return c;
  }, [remaining]);

  const stages = STAGES[phase === "idle" ? mode : ranMode];
  const fixable = open.filter((f) => f.severity === "critical" || f.severity === "high");

  function toggleFixed(id: string) {
    setFixed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader
          title={
            <span className="flex flex-wrap items-center gap-2">
              <Icon.Repo width={15} height={15} className="text-fog-400" />
              <span className="font-mono">{repo.full_name}</span>
              <Chip>main · 8c41f0a</Chip>
            </span>
          }
          subtitle={repo.description ?? undefined}
        />

        <div className="flex flex-col gap-4 border-b border-ink-850 px-5 py-4 sm:flex-row sm:items-center">
          <Segmented
            ariaLabel="Scan mode"
            options={MODES.map((m) => ({ value: m.value, label: m.label }))}
            value={mode}
            onChange={(m) => setMode(m)}
          />
          <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-fog-400">
            {MODES.find((m) => m.value === mode)!.blurb}
          </p>
          <Button onClick={run} loading={phase === "running"} className="shrink-0">
            {phase === "running" ? (
              "Scanning…"
            ) : (
              <>
                <Icon.Scan width={16} height={16} />
                {phase === "done" ? "Run again" : "Run scan"}
              </>
            )}
          </Button>
        </div>

        {phase === "idle" && (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-ink-800 text-iris-300">
              <Icon.Shield />
            </span>
            <p className="max-w-md text-[14px] leading-relaxed text-fog-300">
              Pick a mode and press <strong className="text-fog-100">Run scan</strong>.
              Try Quick first, then Deep, and compare what the AI layer adds.
            </p>
          </div>
        )}

        {phase === "running" && (
          <div className="px-5 py-6">
            <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-ink-800">
              <div
                className="h-full rounded-full bg-iris-500 transition-[width] duration-500"
                style={{ width: `${((step + 1) / stages.length) * 100}%` }}
              />
            </div>
            <ol className="space-y-2.5">
              {stages.map((label, i) => (
                <li
                  key={label}
                  className={cx(
                    "flex items-center gap-3 text-[13.5px]",
                    i < step ? "text-fog-400" : i === step ? "text-fog-100" : "text-fog-600",
                  )}
                >
                  <span className="flex size-5 items-center justify-center">
                    {i < step ? (
                      <Icon.Check width={15} height={15} className="text-[var(--color-sev-pass)]" />
                    ) : i === step ? (
                      <Spinner className="text-iris-300" />
                    ) : (
                      <span className="size-1.5 rounded-full bg-ink-600" />
                    )}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
          </div>
        )}

        {phase === "done" && (
          <div className="grid lg:grid-cols-[300px_1fr]">
            <div className="space-y-5 border-b border-ink-850 p-5 lg:border-b-0 lg:border-r">
              <div className="flex flex-col items-center">
                <RiskGauge score={score} counts={remainingCounts} />
                <p className="mt-3 text-center text-[12.5px] text-fog-500">
                  {riskLabel(score, remainingCounts)} risk · {remaining.length} open
                  {fixed.size > 0 && (
                    <>
                      {" "}
                      · was <span className="tabular-nums">{startScore}</span>
                    </>
                  )}
                </p>
              </div>
              <SeverityBar counts={counts} />

              {fixable.length > 0 && (
                <div className="border-t border-ink-800 pt-4">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-fog-500">
                    What if you fixed…
                  </p>
                  <ul className="mt-2.5 space-y-1.5">
                    {fixable.map((f) => (
                      <li key={f.id}>
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-md px-1 py-1 text-[12.5px] leading-snug text-fog-300 hover:bg-ink-850">
                          <input
                            type="checkbox"
                            checked={fixed.has(f.id)}
                            onChange={() => toggleFixed(f.id)}
                            className="mt-0.5 accent-[var(--color-iris-500)]"
                          />
                          <span className={cx(fixed.has(f.id) && "text-fog-500 line-through")}>
                            {f.title}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 text-[11.5px] leading-relaxed text-fog-500">
                    The score is the same formula the backend uses: no AI in the
                    number, so it moves only when the code changes.
                  </p>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink-850 px-5 py-2.5 text-[12.5px] text-fog-400">
                {ranMode === "deep" ? (
                  <>
                    <Icon.Sparkles width={13} height={13} className="text-iris-400" />
                    <span>
                      The agent confirmed {exploitable} as exploitable, found{" "}
                      {agentFound} the rules missed and ruled out {ruledOut.length}.
                    </span>
                    {ruledOut.length > 0 && (
                      <button
                        onClick={() => setShowRuledOut((v) => !v)}
                        aria-pressed={showRuledOut}
                        className="font-medium text-iris-300 hover:text-iris-200"
                      >
                        {showRuledOut ? "Hide ruled out" : "Show ruled out"}
                      </button>
                    )}
                  </>
                ) : (
                  <span>
                    {ranMode === "quick"
                      ? "Quick mode skips static analysis, history and the AI layer."
                      : "No AI in this mode: findings carry the scanner's evidence and fix, but no verdict."}{" "}
                    Click any finding to open it.
                  </span>
                )}
              </div>
              <ul className="divide-y divide-ink-850">
                {visible.map((f, i) => (
                  <FindingRow
                    key={f.id}
                    finding={f}
                    active={openIndex === i}
                    onOpen={() => setOpenIndex(i)}
                  />
                ))}
              </ul>
            </div>
          </div>
        )}
      </Card>

      {openIndex !== null && visible[openIndex] && (
        <FindingDrawer
          finding={visible[openIndex]}
          position={{ index: openIndex, total: visible.length }}
          onClose={() => setOpenIndex(null)}
          onNavigate={(d) =>
            setOpenIndex((i) => {
              if (i === null) return i;
              const next = i + d;
              return next < 0 || next >= visible.length ? i : next;
            })
          }
        />
      )}
    </>
  );
}
