"use client";

import { useState } from "react";
import { SevDot } from "@/components/app/findings-workbench";
import { Card, CardHeader } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import { cx, relativeTime, shortSha } from "@/lib/format";
import type { ScanJobSummary } from "@/lib/api/types";
import { useAsync } from "@/lib/use-async";

/**
 * "Since the last scan": findings that appeared, findings that are gone, and
 * how the score moved. The baseline is the repository's previous scan of the
 * same branch, or any other finished scan picked from the list.
 */
export function ScanChangesCard({
  scanId,
  others,
  onFinding,
}: {
  scanId: string;
  /** The repository's other scans, to choose a baseline from. */
  others: ScanJobSummary[];
  onFinding: (id: string) => void;
}) {
  const [against, setAgainst] = useState<string>("");
  const [showFixed, setShowFixed] = useState(false);
  const cmp = useAsync(() => api.scans.compare(scanId, against || undefined), [scanId, against]);

  const choices = others.filter((s) => s.id !== scanId && s.status === "succeeded");
  const c = cmp.data;
  if (cmp.error && !c) return null;
  if (!c && !cmp.loading) return null;

  const delta = c?.score_delta ?? null;
  return (
    <Card>
      <CardHeader
        title={c?.baseline ? "Since the previous scan" : "Changes"}
        action={
          choices.length > 1 ? (
            <label className="flex items-center gap-1.5 text-[12px] text-fog-500">
              Compare with
              <select
                value={against}
                onChange={(e) => setAgainst(e.target.value)}
                aria-label="Compare with an earlier scan"
                className="h-7 rounded-md border border-ink-700 bg-ink-850 px-1.5 text-[12px] text-fog-200 focus:border-iris-500 focus:outline-none"
              >
                <option value="">Previous scan</option>
                {choices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {shortSha(s.commit_hash) ?? s.id.slice(0, 7)} · {relativeTime(s.created_at)}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
      />
      {!c ? (
        <p className="px-5 py-4 text-[13px] text-fog-500">Comparing…</p>
      ) : (
        <div className="space-y-4 px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
            <span className={cx("font-medium", c.new.length ? "text-[var(--color-sev-high)]" : "text-fog-400")}>
              {c.new.length} new
            </span>
            <span className={cx("font-medium", c.fixed.length ? "text-[var(--color-sev-pass)]" : "text-fog-400")}>
              {c.fixed.length} fixed
            </span>
            <span className="text-fog-500">{c.unchanged} unchanged</span>
            {delta !== null && delta !== 0 && (
              <span
                className={cx(
                  "ml-auto inline-flex items-center gap-1 tabular-nums",
                  delta < 0 ? "text-[var(--color-sev-pass)]" : "text-[var(--color-sev-high)]",
                )}
                title={`Risk ${c.baseline?.risk_score} → ${c.scan.risk_score}`}
              >
                {delta < 0 ? <Icon.ArrowDown width={13} height={13} /> : <Icon.ArrowUp width={13} height={13} />}
                Risk {Math.abs(delta)} {delta < 0 ? "lower" : "higher"}
              </span>
            )}
          </div>

          {!c.baseline && (
            <p className="text-[12.5px] text-fog-500">
              This is the first finished scan of this branch, so everything counts as new.
            </p>
          )}

          {c.new.length > 0 && (
            <ul className="divide-y divide-ink-850 rounded-lg border border-ink-800">
              {c.new.slice(0, 6).map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => onFinding(f.id)}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] text-fog-200 transition-colors hover:bg-ink-850/70"
                  >
                    <SevDot severity={f.severity} />
                    <span className="min-w-0 flex-1 truncate">{f.title}</span>
                    <span className="rounded bg-[color-mix(in_srgb,var(--color-sev-high)_16%,transparent)] px-1.5 text-[10.5px] font-medium uppercase tracking-wide text-[var(--color-sev-high)]">
                      New
                    </span>
                  </button>
                </li>
              ))}
              {c.new.length > 6 && (
                <li className="px-3 py-2 text-[12px] text-fog-500">and {c.new.length - 6} more in Findings</li>
              )}
            </ul>
          )}

          {c.fixed.length > 0 && (
            <div>
              <button
                onClick={() => setShowFixed((v) => !v)}
                aria-expanded={showFixed}
                className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--color-sev-pass)] hover:underline"
              >
                <Icon.Check width={13} height={13} />
                {showFixed ? "Hide" : "Show"} {c.fixed.length} fixed
              </button>
              {showFixed && (
                <ul className="mt-2 space-y-1">
                  {c.fixed.map((f) => (
                    <li key={f.id} className="flex items-center gap-2.5 px-1 text-[13px] text-fog-500">
                      <SevDot severity={f.severity} className="opacity-50" />
                      <span className="min-w-0 truncate line-through decoration-ink-600">{f.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
