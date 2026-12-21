"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/primitives";
import type { Finding, FindingStatus, FindingTrackingPatch, WorkspaceMember } from "@/lib/api/types";
import { cx } from "@/lib/format";
import { STATUSES, STATUS_LABEL, initials, statusOf } from "@/lib/finding-status";

const SELECT =
  "h-8 min-w-0 rounded-lg border border-ink-700 bg-ink-850 px-2.5 text-[12.5px] text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25";

export type TrackingControls = {
  members: WorkspaceMember[];
  meId: string | null;
  /** Rejects with the error to show. */
  onChange: (patch: FindingTrackingPatch) => Promise<void>;
};

/**
 * Status and owner of a finding, in the finding detail. Kept for the
 * repository, so the next scan shows the same.
 */
export function FindingWorkflow({ finding, members, meId, onChange }: { finding: Finding } & TrackingControls) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = statusOf(finding);
  const assigneeId = finding.assignee?.id ?? "";

  async function change(patch: FindingTrackingPatch) {
    setBusy(true);
    setError(null);
    try {
      await onChange(patch);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save that");
    } finally {
      setBusy(false);
    }
  }

  // Someone assigned who is not in the loaded list still shows by name.
  const known = members.some((m) => m.user_id === assigneeId);

  return (
    <div className={cx("space-y-2 rounded-lg border border-ink-750 bg-ink-850/50 p-3", busy && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<FindingStatus>
          ariaLabel="Status"
          value={status}
          onChange={(s) => s !== status && !busy && void change({ status: s })}
          options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
        />
        <label className="ml-auto flex min-w-0 items-center gap-2 text-[12.5px] text-fog-500">
          {finding.assignee && (
            <span
              aria-hidden="true"
              className="grid size-6 shrink-0 place-items-center rounded-full bg-iris-500/20 text-[10.5px] font-semibold text-iris-200"
            >
              {initials(finding.assignee.name)}
            </span>
          )}
          <span className="sr-only">Assignee</span>
          <select
            aria-label="Assignee"
            value={assigneeId}
            disabled={busy}
            onChange={(e) => void change({ assignee_id: e.target.value || null })}
            className={SELECT}
          >
            <option value="">Unassigned</option>
            {!known && finding.assignee && <option value={finding.assignee.id}>{finding.assignee.name}</option>}
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {(m.display_name || m.email || "Member") + (m.user_id === meId ? " (you)" : "")}
              </option>
            ))}
          </select>
        </label>
        {meId && assigneeId !== meId && (
          <button
            onClick={() => void change({ assignee_id: meId })}
            disabled={busy}
            className="text-[12.5px] text-iris-300 hover:text-iris-200"
          >
            Assign to me
          </button>
        )}
      </div>
      {finding.status_reopened && (
        <p className="text-[12px] text-[var(--color-sev-medium)]">
          Was marked fixed, but the latest scan still found it.
        </p>
      )}
      {status === "fixed" && !finding.status_reopened && (
        <p className="text-[12px] text-fog-500">The next scan of the default branch checks it. If it is still there, it goes back to open.</p>
      )}
      {error && <p className="text-[12px] text-[var(--color-sev-critical)]">{error}</p>}
    </div>
  );
}

/** Compact owner + status for a list row. Nothing for an open, unassigned finding. */
export function WorkflowBadge({ finding }: { finding: Finding }) {
  const status = statusOf(finding);
  if (status === "open" && !finding.assignee && !finding.status_reopened) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      {finding.status_reopened ? (
        <span className="text-[var(--color-sev-medium)]">reopened</span>
      ) : (
        status !== "open" && (
          <span className={status === "fixed" ? "text-[var(--color-sev-pass)]" : "text-iris-300"}>
            {STATUS_LABEL[status].toLowerCase()}
          </span>
        )
      )}
      {finding.assignee && (
        <span
          title={`Assigned to ${finding.assignee.name}`}
          className="grid size-[18px] place-items-center rounded-full bg-iris-500/20 text-[9px] font-semibold text-iris-200"
        >
          {initials(finding.assignee.name)}
        </span>
      )}
    </span>
  );
}
