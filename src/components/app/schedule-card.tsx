"use client";

import { useState } from "react";
import { Card, CardHeader, ErrorNote, Segmented } from "@/components/ui/primitives";
import { api } from "@/lib/api/endpoints";
import type { Repo, ScanSchedule } from "@/lib/api/types";

const HINT: Record<ScanSchedule, string> = {
  off: "Scans only run when someone starts one.",
  daily: "Rescans the default branch about once a day.",
  weekly: "Rescans the default branch about once a week.",
};

/**
 * Automatic rescans. Standard mode on the default branch, run with the access
 * of the person who turned it on (switched off by itself if they leave).
 */
export function ScheduleCard({
  repo,
  workspaceId,
  onChanged,
}: {
  repo: Repo;
  workspaceId: string;
  onChanged: () => void;
}) {
  const [value, setValue] = useState<ScanSchedule>(repo.scan_schedule);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: ScanSchedule) {
    const before = value;
    setValue(next);
    setSaving(true);
    setError(null);
    try {
      await api.repos.setSchedule(workspaceId, repo.id, next);
      onChanged();
    } catch (e) {
      setValue(before);
      setError(e instanceof Error ? e.message : "Could not change the schedule");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader title="Automatic scans" />
      <div className="space-y-3 px-5 py-4">
        <div className={saving ? "pointer-events-none opacity-60" : undefined}>
          <Segmented<ScanSchedule>
            ariaLabel="Automatic scans"
            value={value}
            onChange={(v) => void change(v)}
            options={[
              { value: "off", label: "Off" },
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
            ]}
          />
        </div>
        <p className="text-[12.5px] text-fog-500">{HINT[value]}</p>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Card>
  );
}
