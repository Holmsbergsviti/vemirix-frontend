/**
 * Workspace risk trend, computed from scan records.
 *
 * Demo mode only: the real series comes from `GET /workspaces/{id}/trends`.
 * This mirrors `app/services/trend_service.py :: build_points` so the demo
 * draws the same line the API would for the same scans.
 */
import type { ScanJob, TrendPoint } from "./api/types";

const DAY_MS = 86_400_000;

function utcDay(ms: number): number {
  return Math.floor(ms / DAY_MS) * DAY_MS;
}

export function buildTrend(
  scans: ScanJob[],
  days: number,
  now: number = Date.now(),
): TrendPoint[] {
  const ordered = scans
    .filter((s) => s.status === "succeeded")
    .map((s) => ({ s, at: new Date(s.finished_at ?? s.created_at).getTime() }))
    .sort((a, b) => a.at - b.at);

  const end = utcDay(now);
  const latest = new Map<string, ScanJob>();
  const points: TrendPoint[] = [];
  let i = 0;
  for (let day = end - (days - 1) * DAY_MS; day <= end; day += DAY_MS) {
    while (i < ordered.length && ordered[i].at < day + DAY_MS) {
      latest.set(ordered[i].s.repo_id, ordered[i].s);
      i++;
    }
    const current = [...latest.values()];
    const versions = new Set(current.map((s) => s.score_version));
    const scores = current
      .map((s) => s.risk_score)
      .filter((n): n is number => n !== null);
    const comparable = versions.size === 1 && scores.length > 0;
    const sum = (k: keyof ScanJob) =>
      current.reduce((n, s) => n + (s[k] as number), 0);
    points.push({
      date: new Date(day).toISOString().slice(0, 10),
      repos_scanned: current.length,
      critical: sum("critical_count"),
      high: sum("high_count"),
      medium: sum("medium_count"),
      low: sum("low_count"),
      total: sum("findings_count"),
      max_risk: comparable ? Math.max(...scores) : null,
      score_version: comparable ? [...versions][0] : null,
    });
  }
  return points;
}
