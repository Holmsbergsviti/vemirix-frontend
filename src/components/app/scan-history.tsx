"use client";

import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { RiskBar } from "@/components/app/risk-gauge";
import { ScanStatusPill } from "@/components/app/bits";
import { Icon } from "@/components/ui/icons";
import { SEVERITY_STYLES } from "@/lib/severity";
import { absoluteTime, cx, duration, relativeTime, shortSha } from "@/lib/format";
import type { ScanJobSummary, Severity } from "@/lib/api/types";

/**
 * Every scan of one repository, newest first, one row per scan.
 *
 * A row reads left to right as "which code, did it finish, how bad, what
 * makes it bad, when" so two adjacent rows can be compared at a glance. The
 * whole row opens the scan; the copy button is the only thing that does not.
 */
export function ScanHistoryTable({
  scans,
  currentId,
}: {
  scans: ScanJobSummary[];
  /** The scan the risk gauge above is drawn from, marked "Current". */
  currentId: string | null;
}) {
  const router = useRouter();
  const rows = [...scans].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[720px] text-left">
        <thead>
          <tr className="border-b border-ink-800 text-[11px] uppercase tracking-wider text-fog-500">
            <th className="px-5 py-2.5 font-medium">Commit</th>
            <th className="px-3 py-2.5 font-medium">Status</th>
            <th className="px-3 py-2.5 font-medium">Risk</th>
            <th className="px-3 py-2.5 font-medium">Findings</th>
            <th className="px-3 py-2.5 font-medium">When</th>
            <th className="w-10 px-5 py-2.5" aria-label="Open" />
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-850">
          {rows.map((s) => {
            const inFlight = s.status === "queued" || s.status === "running";
            return (
              <tr
                key={s.id}
                tabIndex={0}
                className="group cursor-pointer transition-colors hover:bg-ink-850/60 focus-visible:bg-ink-850/60 focus-visible:outline-none"
                onClick={() => router.push(`/app/scans/${s.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") router.push(`/app/scans/${s.id}`);
                }}
              >
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <CommitHash hash={s.commit_hash} pending={inFlight} />
                    {s.branch && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-ink-800 px-1.5 py-0.5 text-[11.5px] text-fog-400">
                        <Icon.Code width={10} height={10} />
                        {s.branch}
                      </span>
                    )}
                    {s.pr_number != null && (
                      <span className="rounded-md bg-ink-800 px-1.5 py-0.5 text-[11.5px] text-fog-300">
                        PR #{s.pr_number}
                      </span>
                    )}
                    {s.id === currentId && (
                      <span className="rounded-md bg-iris-500/15 px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wider text-iris-300">
                        Current
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <ScanStatusPill status={s.status} />
                </td>
                <td className="px-3 py-3">
                  <RiskBar score={s.risk_score} counts={s} />
                </td>
                <td className="px-3 py-3">
                  {s.status === "succeeded" ? (
                    <FindingCounts scan={s} />
                  ) : (
                    <span className="text-[13px] text-fog-500">—</span>
                  )}
                </td>
                <td className="px-3 py-3" title={absoluteTime(s.created_at)}>
                  <p className="text-[12.5px] text-fog-300">{relativeTime(s.created_at)}</p>
                  <p className="mt-0.5 text-[11.5px] text-fog-500">
                    {inFlight
                      ? "in progress"
                      : s.finished_at
                        ? `took ${duration(s.created_at, s.finished_at)}`
                        : absoluteTime(s.created_at)}
                  </p>
                </td>
                <td className="px-5 py-3 text-fog-600 group-hover:text-fog-300">
                  <Icon.ChevronRight width={15} height={15} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Short hash with a copy button for the full one. */
export function CommitHash({
  hash,
  pending = false,
  className,
}: {
  hash: string | null;
  /** The worker has not resolved the commit yet. */
  pending?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const short = shortSha(hash);

  if (!hash || !short) {
    return (
      <span className={cx("text-[12.5px] italic text-fog-500", className)}>
        {pending ? "resolving commit…" : "unknown commit"}
      </span>
    );
  }

  async function copy(e: MouseEvent) {
    e.stopPropagation();
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(hash!);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked; the full hash is in the tooltip */
    }
  }

  return (
    <span className={cx("inline-flex items-center gap-1", className)}>
      <span className="font-mono text-[12.5px] text-fog-100" title={hash}>
        {short}
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy full commit hash"}
        title={copied ? "Copied" : "Copy full hash"}
        className="rounded p-0.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
      >
        {copied ? (
          <Icon.Check width={12} height={12} className="text-[var(--color-sev-pass)]" />
        ) : (
          <Icon.Copy width={12} height={12} />
        )}
      </button>
    </span>
  );
}

function FindingCounts({ scan }: { scan: ScanJobSummary }) {
  const counts: [Severity, number][] = [
    ["critical", scan.critical_count],
    ["high", scan.high_count],
    ["medium", scan.medium_count],
  ];
  const shown = counts.filter(([sev, n]) => n > 0 || sev !== "critical");

  if (scan.findings_count === 0) {
    return <span className="text-[12.5px] text-[var(--color-sev-pass)]">None</span>;
  }

  return (
    <div className="flex items-center gap-3 text-[12.5px] tabular-nums">
      {shown.map(([sev, n]) => (
        <span
          key={sev}
          className={cx("inline-flex items-center gap-1.5", n === 0 && "opacity-40")}
          title={`${n} ${SEVERITY_STYLES[sev].label}`}
        >
          <span className={cx("size-1.5 rounded-full", SEVERITY_STYLES[sev].fill)} />
          <span className="text-fog-100">{n}</span>
          <span className="text-fog-500">{SEVERITY_STYLES[sev].label}</span>
        </span>
      ))}
      <span className="text-fog-500">· {scan.findings_count} total</span>
    </div>
  );
}
