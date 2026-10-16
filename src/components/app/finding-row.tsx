"use client";

import { Chip, SeverityChip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import type { Finding } from "@/lib/api/types";
import { cx } from "@/lib/format";
import { CATEGORY_LABELS, confidenceBand } from "@/lib/severity";

/** One finding in a list; opens the finding drawer. */
export function FindingRow({
  finding,
  active,
  onOpen,
}: {
  finding: Finding;
  active: boolean;
  onOpen: () => void;
}) {
  const location = finding.file_path
    ? `${finding.file_path}${finding.line_start ? `:${finding.line_start}` : ""}`
    : "—";

  return (
    <li>
      <button
        onClick={onOpen}
        className={cx(
          "flex w-full items-start gap-3.5 px-5 py-3.5 text-left transition-colors",
          active ? "bg-ink-850" : "hover:bg-ink-850/60",
          finding.suppressed && "opacity-60",
        )}
      >
        <SeverityChip severity={finding.severity} className="mt-0.5 shrink-0" />

        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium leading-snug text-fog-100">
            {finding.title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11.5px] text-fog-500">
            <span className="truncate">{location}</span>
            {finding.cve_id && (
              <span className="text-[var(--color-sev-low)]">{finding.cve_id}</span>
            )}
            {finding.commit_sha && (
              <span title="Removed from the code, still in git history">
                history @ {finding.commit_sha.slice(0, 7)}
              </span>
            )}
            {finding.agent_reported && (
              <span className="text-iris-300" title="No scanner reported this; the AI triage agent found it">
                found by AI
              </span>
            )}
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-5 pt-0.5 sm:flex">
          {finding.agent_verdict && (
            <Chip tone="iris" className="capitalize">
              {finding.agent_verdict.replace(/_/g, " ")}
            </Chip>
          )}
          <span className="w-24 text-right text-[12px] text-fog-500">
            {CATEGORY_LABELS[finding.category]}
          </span>
          <span className="w-16 text-right text-[12px] text-fog-400">
            {confidenceBand(finding.confidence)}
          </span>
          <Icon.ChevronRight width={15} height={15} className="text-ink-600" />
        </div>
      </button>
    </li>
  );
}
