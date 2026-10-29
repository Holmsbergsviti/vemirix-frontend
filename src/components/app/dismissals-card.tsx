"use client";

import { useState } from "react";
import { Button, Card, CardHeader, ErrorNote, Skeleton } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api/endpoints";
import { useAsync } from "@/lib/use-async";
import { relativeTime } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/severity";
import type { Dismissal } from "@/lib/api/types";

const KIND_LABEL: Record<Dismissal["kind"], string> = {
  false_positive: "False positive",
  accepted_risk: "Accepted risk",
};

/**
 * The repository's standing dismissals: findings a person dismissed, which
 * every later scan dismisses again before scoring. Hidden when there are none,
 * since dismissing happens from a finding, not here.
 */
export function DismissalsCard({
  workspaceId,
  repoId,
}: {
  workspaceId: string;
  repoId: string;
}) {
  const confirm = useConfirm();
  const list = useAsync(() => api.repos.dismissals(workspaceId, repoId), [workspaceId, repoId]);
  // `created_by` is a user id; members give it a name. Best effort only.
  const members = useAsync(() => api.workspaces.members(workspaceId), [workspaceId]);
  const nameOf = (userId: string | null) => {
    const m = members.data?.find((x) => x.user_id === userId);
    return m ? (m.display_name ?? m.email) : null;
  };
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function remove(d: Dismissal) {
    const ok = await confirm({
      title: "Stop dismissing this finding?",
      message: `Future scans will count "${d.title}" again. Past scans keep their score.`,
      confirmLabel: "Stop dismissing",
      tone: "danger",
    });
    if (!ok) return;
    setRemoving(d.id);
    setError(null);
    try {
      await api.repos.removeDismissal(workspaceId, repoId, d.id);
      list.mutate((prev) => prev?.filter((x) => x.id !== d.id) ?? prev);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove it");
    } finally {
      setRemoving(null);
    }
  }

  if (list.loading && !list.data) {
    return <Skeleton className="h-24" />;
  }
  if (list.error) {
    return <ErrorNote>{list.error}</ErrorNote>;
  }
  if (!list.data || list.data.length === 0) return null;

  return (
    <Card>
      <CardHeader
        title="Dismissed findings"
        subtitle="Every new scan of this repository leaves these out of the score."
      />
      {error && (
        <div className="px-5 pt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}
      <ul className="divide-y divide-ink-850">
        {list.data.map((d) => (
          <li key={d.id} className="flex flex-wrap items-start gap-3 px-5 py-3.5">
            <div className="min-w-0 flex-1">
              <p className="break-words text-[13.5px] font-medium text-fog-100">{d.title}</p>
              <p className="mt-0.5 break-all font-mono text-[11.5px] text-fog-500">
                {d.file_path ?? CATEGORY_LABELS[d.category]}
              </p>
              <p className="mt-1 break-words text-[12.5px] text-fog-400">
                {KIND_LABEL[d.kind]}
                {nameOf(d.created_by) ? ` · ${nameOf(d.created_by)}` : ""} · {relativeTime(d.created_at)}
                {d.reason ? ` · “${d.reason}”` : ""}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={removing === d.id}
              onClick={() => void remove(d)}
            >
              Stop dismissing
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
