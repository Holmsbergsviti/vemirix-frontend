/**
 * Activity log helpers: labels, the demo log, and the export used in demo mode.
 *
 * The real export is rendered by the API (`GET /workspaces/{id}/activity/export`);
 * `activityCsv` mirrors its columns and formula escaping so the demo download
 * looks the same.
 */
import type { ActivityCategory, ActivityEvent } from "./api/types";

export const ACTIVITY_CATEGORIES: { value: ActivityCategory | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "auth", label: "Sign-ins" },
  { value: "member", label: "Members" },
  { value: "repo", label: "Repos" },
  { value: "scan", label: "Scans" },
  { value: "finding", label: "Findings" },
  { value: "settings", label: "Settings" },
];

export const ACTIVITY_PERIODS: { value: string; label: string; days: number | null }[] = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 },
  { value: "all", label: "Year", days: null },
];

export interface ActivityQuery {
  category?: ActivityCategory;
  since?: string;
  before?: string;
  limit?: number;
}

export function sinceForPeriod(period: string, now: number = Date.now()): string | undefined {
  const days = ACTIVITY_PERIODS.find((p) => p.value === period)?.days;
  return days ? new Date(now - days * 86_400_000).toISOString() : undefined;
}

/** Apply the API's filters and cursor paging to an in-memory log (demo mode). */
export function pageActivity(
  all: ActivityEvent[],
  q: ActivityQuery,
): { events: ActivityEvent[]; next_cursor: string | null } {
  let rows = [...all].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  if (q.category) rows = rows.filter((e) => e.category === q.category);
  if (q.since) rows = rows.filter((e) => e.at >= q.since!);
  if (q.before) {
    const i = rows.findIndex((e) => e.id === q.before);
    rows = i >= 0 ? rows.slice(i + 1) : [];
  }
  const limit = q.limit ?? 50;
  const events = rows.slice(0, limit);
  return { events, next_cursor: rows.length > limit ? events[events.length - 1].id : null };
}

const FORMULA_START = ["=", "+", "-", "@", "\t", "\r"];

/** A CSV cell: quoted when needed, and never readable as a spreadsheet formula. */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (FORMULA_START.some((c) => text.startsWith(c))) text = "'" + text;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const ACTIVITY_CSV_COLUMNS = [
  "time_utc", "actor", "actor_type", "action", "category", "summary",
  "target_type", "target_id", "target_name", "details",
] as const;

export function activityCsv(events: ActivityEvent[]): string {
  const lines = [ACTIVITY_CSV_COLUMNS.join(",")];
  for (const e of events) {
    const details = Object.keys(e.details).length ? JSON.stringify(e.details) : "";
    lines.push(
      [
        e.at, e.actor.name, e.actor.kind, e.action, e.category, `${e.actor.name} ${e.summary}`,
        e.target?.type, e.target?.id, e.target?.name, details,
      ].map(csvCell).join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}

// ── Demo log ───────────────────────────────────────────────────────────────

type DemoRow = [
  minutesAgo: number,
  action: string,
  category: ActivityCategory,
  summary: string,
  actor: string,
  target?: { type: string; name: string },
  details?: Record<string, unknown>,
  kind?: ActivityEvent["actor"]["kind"],
];

const DEMO_ROWS: DemoRow[] = [
  [6, "auth.signed_in", "auth", "signed in with GitHub", "Demo User", undefined, { method: "github" }],
  [24, "finding.dismissed", "finding", 'dismissed "Hardcoded JWT secret in test fixture" as a false positive', "Maya Osei", { type: "finding", name: "Hardcoded JWT secret in test fixture" }, { repo: "acme/billing-api", kind: "false_positive" }],
  [41, "finding.assigned", "finding", 'assigned "SQL built from request input" to Tomas Berg', "Maya Osei", { type: "finding", name: "SQL built from request input" }, { repo: "acme/billing-api", assignee: "Tomas Berg" }],
  [55, "scan.started", "scan", "started a deep scan of acme/billing-api (main)", "Demo User", { type: "repo", name: "acme/billing-api" }, { mode: "deep", branch: "main" }],
  [130, "scan.started", "scan", "started a pull request scan of acme/web-app (feat/checkout) for pull request #214", "GitHub pull request", { type: "repo", name: "acme/web-app" }, { mode: "pr", pr_number: 214 }, "system"],
  [190, "finding.fix_requested", "finding", 'asked the AI to fix "Outdated lodash with prototype pollution"', "Tomas Berg", { type: "finding", name: "Outdated lodash with prototype pollution" }, { repo: "acme/web-app" }],
  [260, "scan.report_downloaded", "scan", "downloaded the PDF report of a scan of acme/billing-api", "Maya Osei", { type: "repo", name: "acme/billing-api" }],
  [410, "scan.started", "scan", "started a standard scan of acme/infra (main)", "Demo User via API key 'ci-agent'", { type: "repo", name: "acme/infra" }, { mode: "standard", branch: "main" }, "api_key"],
  [720, "api_key.created", "settings", "created the API key ci-agent", "Demo User", { type: "api_key", name: "ci-agent" }, { scopes: "read,scan" }],
  [1440, "scan.started", "scan", "started a standard scan of acme/billing-api (main)", "Scheduled scan", { type: "repo", name: "acme/billing-api" }, { mode: "standard", run_as: "Demo User" }, "system"],
  [1500, "member.role_changed", "member", "changed Maya Osei's role from member to admin", "Demo User", { type: "member", name: "Maya Osei" }, { from: "member", to: "admin" }],
  [1560, "webhook.set", "settings", "set the alert webhook to hooks.slack.com", "Demo User", undefined, { host: "hooks.slack.com" }],
  [2900, "repo.schedule_changed", "repo", "set automatic scans of acme/billing-api to daily", "Demo User", { type: "repo", name: "acme/billing-api" }, { schedule: "daily" }],
  [3100, "member.joined", "member", "joined the workspace as member", "Tomas Berg", { type: "member", name: "Tomas Berg" }, { role: "member" }],
  [3200, "member.invited", "member", "invited tomas@example.com as member", "Demo User", { type: "invite", name: "tomas@example.com" }, { role: "member" }],
  [14400, "domain.verified", "settings", "verified the domain app.acme.dev", "Demo User", { type: "domain", name: "app.acme.dev" }, { method: "dns_txt" }],
  [28800, "repo.connected", "repo", "connected acme/web-app", "Demo User", { type: "repo", name: "acme/web-app" }],
  [28810, "repo.connected", "repo", "connected acme/billing-api", "Demo User", { type: "repo", name: "acme/billing-api" }],
  [29000, "auth.signed_up", "auth", "created an account", "Demo User", undefined, { method: "github" }],
];

export function demoActivity(now: number = Date.now()): ActivityEvent[] {
  return DEMO_ROWS.map(([ago, action, category, summary, actor, target, details, kind], i) => ({
    id: `act_${String(i).padStart(3, "0")}`,
    at: new Date(now - ago * 60_000).toISOString(),
    action,
    category,
    summary,
    actor: { kind: kind ?? "user", id: kind === "system" ? null : `usr_${actor}`, name: actor },
    target: target ? { type: target.type, id: null, name: target.name } : null,
    details: details ?? {},
  }));
}
