"use client";

import { useState } from "react";
import { Card, CardHeader, ErrorNote, Segmented } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import type { PrCheckMode, Repo } from "@/lib/api/types";
import { useAsync } from "@/lib/use-async";

const HINT: Record<PrCheckMode, string> = {
  off: "Pull requests are not scanned automatically.",
  report: "Every pull request gets a Vemirix check with its new findings. It never fails.",
  critical: "The check fails when a pull request adds a critical finding.",
  high: "The check fails when a pull request adds a high or critical finding.",
  medium: "The check fails when a pull request adds a medium, high or critical finding.",
};

/**
 * Automatic pull request checks through the Vemirix GitHub App: each PR is
 * scanned against its base and gets a "Vemirix" check with notes on the lines.
 */
export function PrChecksCard({
  repo,
  workspaceId,
  onChanged,
}: {
  repo: Repo;
  workspaceId: string;
  onChanged: () => void;
}) {
  const info = useAsync(() => api.github.app(), []);
  const [value, setValue] = useState<PrCheckMode>(repo.pr_checks ?? "off");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enabled = info.data?.enabled ?? false;
  const installUrl = info.data?.install_url ?? null;

  async function change(next: PrCheckMode) {
    const before = value;
    setValue(next);
    setSaving(true);
    setError(null);
    try {
      await api.repos.setPrChecks(workspaceId, repo.id, next);
      onChanged();
    } catch (e) {
      setValue(before);
      setError(e instanceof Error ? e.message : "Could not change pull request checks");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Pull request checks" />
      <div className="space-y-3 px-5 py-4">
        {info.loading && !info.data ? (
          <p className="text-[12.5px] text-fog-500">Loading…</p>
        ) : !enabled ? (
          <p className="text-[12.5px] text-fog-500">Not set up on this server yet.</p>
        ) : (
          <>
            <div className={saving ? "pointer-events-none opacity-60" : undefined}>
              <Segmented<PrCheckMode>
                ariaLabel="Pull request checks"
                value={value}
                onChange={(v) => void change(v)}
                options={[
                  { value: "off", label: "Off" },
                  { value: "report", label: "Report only" },
                  { value: "critical", label: "Critical" },
                  { value: "high", label: "High+" },
                  { value: "medium", label: "Medium+" },
                ]}
              />
            </div>
            <p className="text-[12.5px] text-fog-500">{HINT[value]}</p>
            {error && <ErrorNote>{error}</ErrorNote>}
            {installUrl && (
              <a
                href={installUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[12.5px] text-iris-300 hover:text-iris-200"
              >
                <Icon.Github width={13} height={13} />
                Install the Vemirix GitHub App on {repo.full_name}
              </a>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
