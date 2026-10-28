import { describe, expect, it } from "vitest";
import { buildTrend } from "./trend";
import type { ScanJob } from "./api/types";

const DAY = 86_400_000;
const now = Date.UTC(2026, 9, 20, 12);

function scan(repo: string, daysAgo: number, risk: number, version: number | null = 2): ScanJob {
  const at = new Date(now - daysAgo * DAY).toISOString();
  return {
    id: `${repo}-${daysAgo}`, repo_id: repo, status: "succeeded", mode: "standard",
    risk_score: risk, score_version: version, findings_count: 3, critical_count: 1,
    high_count: 1, medium_count: 1, low_count: 0, info_count: 0, commit_hash: null,
    branch: "main", base_ref: null, started_at: at, finished_at: at, error_message: null,
    created_at: at,
  };
}

describe("buildTrend", () => {
  it("has one point per day, oldest first, ending today", () => {
    const points = buildTrend([], 7, now);
    expect(points).toHaveLength(7);
    expect(points[6].date).toBe("2026-10-20");
    expect(points[0].date).toBe("2026-10-14");
    expect(points.every((p) => p.max_risk === null)).toBe(true);
  });

  it("carries each repo's latest scan forward and sums across repos", () => {
    const points = buildTrend([scan("a", 5, 40), scan("b", 2, 70), scan("a", 1, 20)], 7, now);
    expect(points[1].repos_scanned).toBe(1);
    expect(points[1].max_risk).toBe(40);
    expect(points[4].max_risk).toBe(70);
    expect(points[6]).toMatchObject({ repos_scanned: 2, critical: 2, total: 6, max_risk: 70 });
  });

  it("does not compare scores across formula versions", () => {
    const points = buildTrend([scan("a", 1, 90, null), scan("b", 1, 30, 2)], 3, now);
    expect(points[2].max_risk).toBeNull();
    expect(points[2].score_version).toBeNull();
  });

  it("ignores scans that did not succeed", () => {
    const failed = { ...scan("a", 1, 99), status: "failed" as const };
    expect(buildTrend([failed], 3, now)[2].repos_scanned).toBe(0);
  });
});
