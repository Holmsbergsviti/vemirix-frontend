/**
 * Workspace activity log: who did what, for owners and admins.
 *
 * Maps to `vemirix-backend/app/api/v1/endpoints/activity.py`. In demo mode it
 * pages and exports a fixed sample log (`lib/activity.ts`).
 */
import { fetchDownload, request } from "./client";
import { isDemo } from "../demo";
import { activityCsv, demoActivity, pageActivity, type ActivityQuery } from "../activity";
import type { ActivityPage } from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function query(q: ActivityQuery & { format?: string }): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

export const activity = {
  /** `GET /workspaces/{id}/activity`: newest first; 403 for members. */
  async list(workspaceId: string, q: ActivityQuery = {}): Promise<ActivityPage> {
    if (isDemo()) {
      await sleep(220);
      return pageActivity(demoActivity(), q);
    }
    return request<ActivityPage>(`/workspaces/${workspaceId}/activity${query(q)}`);
  },

  /** `GET /workspaces/{id}/activity/export`: the matching events as a CSV or JSON file. */
  async export(
    workspaceId: string,
    format: "csv" | "json",
    q: Omit<ActivityQuery, "before" | "limit"> = {},
  ): Promise<{ blob: Blob; filename: string; truncated: boolean }> {
    const day = new Date().toISOString().slice(0, 10);
    const fallback = `vemirix-activity-${day}.${format}`;
    if (isDemo()) {
      await sleep(300);
      const { events } = pageActivity(demoActivity(), { ...q, limit: 50_000 });
      const blob =
        format === "csv"
          ? new Blob([activityCsv(events)], { type: "text/csv;charset=utf-8" })
          : new Blob([JSON.stringify(events, null, 2)], { type: "application/json" });
      return { blob, filename: fallback, truncated: false };
    }
    const res = await fetchDownload(`/workspaces/${workspaceId}/activity/export${query({ ...q, format })}`);
    return { ...res, filename: res.filename ?? fallback };
  },
};
