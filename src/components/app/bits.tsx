"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { SEVERITY_STYLES } from "@/lib/severity";
import { cx } from "@/lib/format";
import type { ScanStatus, Severity } from "@/lib/api/types";

/** Scan status as a labelled pill. Running gets a live pulse; nothing else moves. */
export function ScanStatusPill({ status }: { status: ScanStatus }) {
  const map: Record<ScanStatus, { label: string; dot: string; text: string }> = {
    queued: { label: "Queued", dot: "bg-fog-400", text: "text-fog-300" },
    running: { label: "Running", dot: "bg-iris-400", text: "text-iris-300" },
    succeeded: {
      label: "Succeeded",
      dot: "bg-[var(--color-sev-pass)]",
      text: "text-[var(--color-sev-pass)]",
    },
    failed: {
      label: "Failed",
      dot: "bg-[var(--color-sev-critical)]",
      text: "text-[var(--color-sev-critical)]",
    },
    cancelled: { label: "Cancelled", dot: "bg-fog-500", text: "text-fog-500" },
  };
  const s = map[status];

  return (
    <span className={cx("inline-flex items-center gap-2 text-[12.5px] font-medium", s.text)}>
      <span className="relative flex size-2">
        <span className={cx("size-2 rounded-full", s.dot)} />
        {status === "running" && (
          <span className={cx("pulse-ring absolute inset-0 rounded-full", s.text)} />
        )}
      </span>
      {s.label}
    </span>
  );
}

/**
 * Severity distribution as a single stacked bar.
 *
 * One bar rather than five numbers: the useful question is "what is the shape
 * of this backlog", and proportion answers it faster than a count row does.
 * Counts are still available on hover and in the legend below it.
 */
export function SeverityBar({
  counts,
  other,
  showLegend = true,
}: {
  counts: Partial<Record<Severity, number>>;
  /**
   * Findings known to exist but not broken down by severity. The scan job
   * exposes only critical and high counts, so a workspace-level roll-up can
   * account for the rest without pretending to know their severities.
   */
  other?: number;
  showLegend?: boolean;
}) {
  const order: Severity[] = ["critical", "high", "medium", "low", "info"];
  const otherCount = other ?? 0;
  const total =
    order.reduce((sum, s) => sum + (counts[s] ?? 0), 0) + otherCount;

  if (total === 0) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-[var(--color-sev-pass)]">
        <Icon.ShieldCheck width={15} height={15} />
        No findings
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex h-2 overflow-hidden rounded-full bg-ink-800">
        {order.map((s) => {
          const n = counts[s] ?? 0;
          if (n === 0) return null;
          return (
            <div
              key={s}
              className={SEVERITY_STYLES[s].fill}
              style={{ width: `${(n / total) * 100}%` }}
              title={`${n} ${SEVERITY_STYLES[s].label}`}
            />
          );
        })}
        {otherCount > 0 && (
          <div
            className="bg-ink-600"
            style={{ width: `${(otherCount / total) * 100}%` }}
            title={`${otherCount} medium and below`}
          />
        )}
      </div>

      {showLegend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {order.map((s) => {
            const n = counts[s] ?? 0;
            if (n === 0) return null;
            return (
              <span key={s} className="flex items-center gap-1.5 text-[12px] text-fog-400">
                <span className={cx("size-1.5 rounded-full", SEVERITY_STYLES[s].fill)} />
                <span className="tabular-nums text-fog-200">{n}</span>
                {SEVERITY_STYLES[s].label}
              </span>
            );
          })}
          {otherCount > 0 && (
            <span className="flex items-center gap-1.5 text-[12px] text-fog-400">
              <span className="size-1.5 rounded-full bg-ink-600" />
              <span className="tabular-nums text-fog-200">{otherCount}</span>
              medium and below
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** A single headline number with a label and optional trend. */
export function StatTile({
  label,
  value,
  hint,
  tone = "default",
  href,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "default" | "critical" | "pass";
  href?: string;
}) {
  const toneClass = {
    default: "text-fog-100",
    critical: "text-[var(--color-sev-critical)]",
    pass: "text-[var(--color-sev-pass)]",
  }[tone];

  const inner = (
    <>
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fog-500">
        {label}
      </p>
      <p className={cx("mt-3 text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums", toneClass)}>
        {value}
      </p>
      {hint && <p className="mt-2 text-[12.5px] text-fog-500">{hint}</p>}
    </>
  );

  const className =
    "surface relative block overflow-hidden rounded-[var(--radius-card)] p-5 transition-[background-color,border-color]";

  return href ? (
    <Link href={href} className={cx(className, "hover:!border-white/[0.12] hover:bg-ink-850")}>
      {inner}
    </Link>
  ) : (
    <div className={className}>{inner}</div>
  );
}

/** Monospace code/evidence block with an optional file:line caption. */
export function EvidenceBlock({
  evidence,
  location,
}: {
  evidence: string | null;
  location?: string | null;
}) {
  if (!evidence) return null;
  return (
    <div className="overflow-hidden rounded-lg border border-ink-750 bg-ink-950">
      {location && (
        <div className="border-b border-ink-800 px-3.5 py-2 font-mono text-[11.5px] text-fog-500">
          {location}
        </div>
      )}
      <pre className="thin-scroll overflow-x-auto px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-fog-200">
        {evidence}
      </pre>
    </div>
  );
}
