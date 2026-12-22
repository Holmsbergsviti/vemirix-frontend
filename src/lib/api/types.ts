/**
 * Wire types for the Vemirix API (`/api/v1`).
 *
 * These are derived from the endpoint modules in `vemirix-backend/app/api/v1/`
 * — the Pydantic `*Out` models, not the prose docs — and cross-checked against
 * `docs/api.md`. Where the two disagreed, the code won and the doc was
 * corrected.
 *
 * **This file is the contract.** When the backend changes a response shape,
 * change it here first: everything else is typed off it, so `tsc` will walk you
 * to every screen that needs updating.
 */

// ── Enumerations ───────────────────────────────────────────────────────────

/** `app/models/finding.py :: FindingSeverity` */
export const SEVERITIES = ["critical", "high", "medium", "low", "info"] as const;
export type Severity = (typeof SEVERITIES)[number];

/** `app/models/finding.py :: FindingCategory` */
export const CATEGORIES = [
  "secrets",
  "dependencies",
  "sast",
  "configuration",
  "auth",
  "logic",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * `app/models/scan_job.py :: ScanStatus`.
 *
 * Note the terminal success value is `succeeded`, not `completed`, and the
 * initial value is `queued`, not `pending`.
 */
export const SCAN_STATUSES = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "cancelled",
] as const;
export type ScanStatus = (typeof SCAN_STATUSES)[number];

/** A scan is finished — nothing further will change. */
export const TERMINAL_STATUSES: ReadonlySet<ScanStatus> = new Set([
  "succeeded",
  "failed",
  "cancelled",
]);

/**
 * `app/core/modes.py`. quick: secrets + deps; standard: every scanner, no AI;
 * deep: standard + the AI agent; pr: secrets + deps + static analysis on a
 * branch, keeping only the findings it introduces against a base branch;
 * live: standard + active probing of the running site (off unless the server
 * turns it on). The plan caps a scan, the mode picks what runs.
 */
export const SCAN_MODES = ["quick", "standard", "deep", "pr", "live"] as const;
export type ScanMode = (typeof SCAN_MODES)[number];

/** `GET /scans/modes` → `ScanModeOut`. */
export interface ScanModeInfo {
  mode: ScanMode;
  label: string;
  description: string;
  available: boolean;
  /** Why the mode cannot run here; null when it can. */
  reason: string | null;
}

/** `app/models/workspace.py :: MemberRole` */
export type WorkspaceRole = "owner" | "admin" | "member";

/** `app/models/workspace.py :: WorkspaceType` */
export type WorkspaceType = "personal" | "org";

/** `app/ai/risk_score.py :: _label` */
export type RiskLabel = "Critical" | "High" | "Moderate" | "Low" | "Minimal";

// ── Resources ──────────────────────────────────────────────────────────────

/** `users.py :: UserOut`, also nested inside `auth.py :: AuthResponse`. */
export interface User {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

/** `app/core/security.py :: TokenPair` */
export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

/**
 * `auth.py :: AuthResponse` — what register, login and the GitHub callback all
 * return. It is *not* a bare token pair: the user object comes with it, which
 * saves a `/users/me` round-trip on sign-in.
 */
export interface AuthResponse {
  user: User;
  tokens: TokenPair;
  is_new: boolean;
}

/** `auth.py :: github_authorize` — returns the URL to send the browser to. */
export interface GithubAuthorizeResponse {
  url: string;
  state: string;
}

/** `workspaces.py :: WorkspaceOut` */
export interface Workspace {
  id: string;
  name: string;
  slug: string;
  type: WorkspaceType;
  role: WorkspaceRole | null;
}

/** `workspaces.py :: InviteOut`. `url` is only present right after creation. */
export interface WorkspaceInvite {
  id: string;
  email: string;
  role: Exclude<WorkspaceRole, "owner">;
  created_at: string;
  expires_at: string;
  url: string | null;
}

/** `workspaces.py :: InviteResultOut` — exactly one of the two is set. */
export interface InviteResult {
  member: WorkspaceMember | null;
  invite: WorkspaceInvite | null;
}

/** `invites.py :: InvitePreviewOut`. */
export interface InvitePreview {
  workspace_id: string;
  workspace_name: string;
  role: Exclude<WorkspaceRole, "owner">;
  email: string;
  invited_by: string | null;
  expires_at: string;
  already_member: boolean;
}

/** `workspaces.py :: MemberOut` — no avatar is returned here. */
export interface WorkspaceMember {
  user_id: string;
  email: string | null;
  display_name: string | null;
  role: WorkspaceRole;
}

/**
 * `repos.py :: RepoOut` — a repository attached to a workspace.
 *
 * Two things to know. The field is `is_private`, while the *attach request*
 * body sends `private` — an asymmetry in the API, absorbed here so no component
 * has to know about it. And there is no `created_at`, no `last_scan_at` and no
 * risk score: last-scan information comes from the scan-history endpoint.
 */
export interface Repo {
  id: string;
  workspace_id: string;
  github_repo_id: number;
  full_name: string;
  owner: string;
  name: string;
  is_private: boolean;
  default_branch: string;
  description: string | null;
  /**
   * The site this repository runs on, or null. Only settable once the
   * hostname is verified for the workspace, and re-verified before every scan
   * — so this value alone authorises nothing.
   */
  deployed_url: string | null;
  /** Listed first. Shared by everyone in the workspace. */
  pinned: boolean;
  /** Saved drag-and-drop order; null sorts after, by name. */
  position: number | null;
  /** The group heading it is filed under, or null. */
  group: string | null;
  /**
   * Newest succeeded scan. Filled on the list endpoint only (null on
   * single-repo responses), so lists need one request, not one per repo.
   */
  latest_scan: RepoLatestScan | null;
  /** A scan is queued or running. List endpoint only. */
  scanning: boolean;
  /** Risk of the last few finished scans, oldest first, same score version. List endpoint only. */
  trend: number[];
  /** Automatic rescans of the default branch. Runs as the member who turned it on. */
  scan_schedule: ScanSchedule;
  /**
   * Automatic pull request checks through the GitHub App. "report" posts
   * results and never fails; the others fail the check on a NEW finding at
   * that severity or worse. Optional: older API versions do not send it.
   */
  pr_checks?: PrCheckMode;
}

export type ScanSchedule = "off" | "daily" | "weekly";

export type PrCheckMode = "off" | "report" | "critical" | "high" | "medium";

/** `github.py :: GitHubAppOut` — whether PR checks are set up on this server. */
export interface GitHubAppInfo {
  enabled: boolean;
  install_url: string | null;
  /** Whether "Fix with AI" can run here. Absent from an older API. */
  fix_enabled?: boolean;
  /** Why it cannot, in words to show. */
  fix_unavailable_reason?: string | null;
}

/** `fixes.py :: FixAttemptOut` — one try at fixing a finding with a pull request. */
export interface FixAttempt {
  id: string;
  finding_id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  /** "verified": a rescan no longer finds it. "partial": it could not be fully confirmed. */
  verification: "verified" | "partial" | null;
  base_branch: string;
  branch: string | null;
  pr_number: number | null;
  pr_url: string | null;
  summary: string | null;
  /** Unified diff, secrets masked. */
  diff: string | null;
  error_message: string | null;
  created_at: string;
  finished_at: string | null;
}

/**
 * `scans.py :: ScanComparisonOut` — what changed since an earlier scan of the
 * same repository. Findings are matched by fingerprint; dismissed ones count in
 * neither list.
 */
export interface ScanComparison {
  scan: ScanJob;
  /** Null when nothing earlier exists, so every finding is new. */
  baseline: ScanJob | null;
  new: Finding[];
  fixed: Finding[];
  unchanged: number;
  /** This scan's score minus the baseline's; null without either score. */
  score_delta: number | null;
}

/** `repos.py :: LatestScanOut`. */
export interface RepoLatestScan {
  id: string;
  risk_score: number | null;
  score_version: number | null;
  findings_count: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  branch: string | null;
  created_at: string;
  finished_at: string | null;
}

/** Body of `PATCH /repos/{id}` and `PATCH /repos`: leave a field out to keep it. */
export interface RepoLayoutPatch {
  pinned?: boolean;
  group?: string | null;
}

/**
 * `domains.py :: DomainOut` — proof that a workspace controls a hostname.
 *
 * Nothing is scanned over the network without one. A code scan is authorised
 * by GitHub; a hostname is authorised by nobody, so this is the gate.
 */
export type VerificationMethod = "dns_txt" | "http_file" | "html_meta";

/**
 * `ownership.py :: domain_status`. verified: passed in the last 30 days.
 * expired: passed once, re-checked automatically before the next scan.
 * failed: checked and not found. pending: never checked.
 */
export type DomainStatus = "pending" | "verified" | "expired" | "failed";

export interface DomainChallenge {
  dns_record_name: string;
  dns_record_type: string;
  dns_record_value: string;
  meta_tag: string;
  meta_url: string;
  http_url: string;
  http_file_contents: string;
}

export interface VerifiedDomain {
  id: string;
  hostname: string;
  status: DomainStatus;
  /** `status === "verified"`. The API computes this; do not derive it. */
  verified: boolean;
  method: VerificationMethod | null;
  /** A DNS proof also covers every subdomain. */
  covers_subdomains: boolean;
  verified_at: string | null;
  expires_at: string | null;
  last_checked_at: string | null;
  /**
   * What the last check found, in words meant for the person reading it.
   * Set alongside a verified status when a re-check could not be completed.
   */
  last_error: string | null;
  expires_in_days: number;
  instructions: DomainChallenge;
}

/** `repos.py :: BranchOut` — read live from GitHub, default branch first. */
export interface Branch {
  name: string;
  protected: boolean;
  is_default: boolean;
}

/**
 * `github.py :: GithubRepoOut` — a repository as GitHub exposes it, before it
 * is attached. There is no nested `owner` object; the owner login is the first
 * segment of `full_name`.
 */
export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  description: string | null;
  clone_url: string;
  updated_at: string | null;
}

/** The owner login, which the API leaves implicit in `full_name`. */
export function githubRepoOwner(repo: GithubRepo): string {
  return repo.full_name.split("/")[0] ?? "";
}

/**
 * `scans.py :: ScanJobOut` — the full scan record, returned by
 * `POST /scans`, `GET /scans/{id}` and `POST /scans/{id}/cancel`.
 */
export interface ScanJob {
  id: string;
  repo_id: string;
  status: ScanStatus;
  mode: ScanMode;
  risk_score: number | null;
  /**
   * Which scoring formula produced `risk_score`. `null` for scans run before
   * 2026-09-20, `2` after. **Only compare two scores when this matches** —
   * v1 clipped at 100 from two criticals onward, so a history chart drawn
   * across the boundary shows a cliff that is a formula change, not an event.
   */
  score_version: number | null;
  findings_count: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
  commit_hash: string | null;
  branch: string | null;
  /** pr mode: the base branch this scan was diffed against; null otherwise. */
  base_ref: string | null;
  /** The pull request that started this scan (PR checks); null otherwise. */
  pr_number?: number | null;
  /** The PR commit its GitHub check run is attached to. */
  head_sha?: string | null;
  started_at: string | null;
  finished_at: string | null;
  error_message: string | null;
  created_at: string;
  /**
   * The AI layer's summary of the scan; `null` when no AI ran (quick and
   * standard modes, or no provider) or the stored value could not be parsed.
   * Optional because older API versions do not send it.
   */
  executive_summary?: ExecutiveSummary | null;
  /** The AI layer's ordered remediation plan; same rules as the summary. */
  fix_plan?: FixPlan | null;
}

/**
 * Why a person dismissed a finding: `false_positive` (the scanner is wrong)
 * or `accepted_risk` (it is right, and the team accepts it).
 */
export type DismissKind = "false_positive" | "accepted_risk";

/** `scans.py :: FindingChangeOut` — the finding as changed, and the rescored scan. */
export interface FindingChange {
  finding: Finding;
  scan: ScanJob;
}

/**
 * `repos.py :: DismissalOut`. A repository-wide rule: later scans dismiss
 * findings with the same category, title and file before scoring.
 */
export interface Dismissal {
  id: string;
  category: Category;
  title: string;
  file_path: string | null;
  kind: DismissKind;
  reason: string | null;
  created_by: string | null;
  created_at: string;
}

/** `app/ai/providers/schemas.py :: ExecSummaryOutput`. */
export interface ExecutiveSummary {
  overview: string;
  top_risks: string[];
  immediate_actions: string[];
  positive_notes: string[];
}

export type FixPriority = "immediate" | "short_term" | "long_term";

export interface FixPlanStep {
  order: number;
  title: string;
  finding_titles: string[];
  action: string;
  verification: string;
  priority: FixPriority;
}

/** `app/ai/providers/schemas.py :: FixPlanOutput`. */
export interface FixPlan {
  summary: string;
  steps: FixPlanStep[];
}

/**
 * `repos.py :: ScanJobOut` — the *reduced* record returned by the scan-history
 * endpoint. A different shape from the one above, under the same name in the
 * backend: no `repo_id`, no `mode`, no `started_at` / `finished_at`, and only
 * the critical and high counts.
 *
 * Kept as its own type rather than making `ScanJob` fields optional, so a
 * component cannot accidentally read a duration that this endpoint never sends.
 */
export interface ScanJobSummary {
  id: string;
  status: ScanStatus;
  risk_score: number | null;
  /** See `ScanJob.score_version`. A trend drawn from this endpoint must not
   *  join points whose versions differ. */
  score_version: number | null;
  findings_count: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  commit_hash: string | null;
  branch: string | null;
  created_at: string;
  finished_at: string | null;
  /** Set when a pull request started the scan (PR checks). */
  pr_number?: number | null;
}

/** A history entry with the repo it belongs to, attached client-side. */
export type ScanHistoryEntry = ScanJobSummary & { repo_id: string };

/**
 * `workspaces.py :: TrendPointOut` — one UTC day of
 * `GET /workspaces/{id}/trends`, oldest first.
 *
 * Counts are summed over each repository's latest succeeded scan as of the
 * end of that day. `max_risk` is null on a day whose scans used different
 * scoring formulas, so a line drawn from it must break there.
 */
export interface TrendPoint {
  /** `YYYY-MM-DD`, UTC. */
  date: string;
  repos_scanned: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  total: number;
  max_risk: number | null;
  score_version: number | null;
}

/** `scans.py :: FindingOut` */
export interface Finding {
  id: string;
  category: Category;
  severity: Severity;
  /**
   * The scanner's own judgement, as one of exactly three values: 0.95 (high),
   * 0.75 (medium) or 0.55 (low). Not a measured probability — render it with
   * `confidenceBand()`, never as a percentage.
   *
   * A finding whose severity was capped because the credential looks
   * non-production carries 0.55 and explains itself at the end of
   * `description`. See the backend's `docs/scanning.md`.
   */
  confidence: number;
  title: string;
  description: string;
  file_path: string | null;
  line_start: number | null;
  line_end: number | null;
  evidence: string | null;
  remediation: string | null;
  cve_id: string | null;
  cvss_score: number | null;
  ai_explanation: string | null;
  ai_fix_step: string | null;
  fingerprint: string;

  /**
   * Set only for a credential that was removed from the code but is still in
   * git history: the commit it was read from. `file_path` and `line_start`
   * then point into that commit, and may not exist in the current code.
   * Optional so older API responses still type-check.
   */
  commit_sha?: string | null;

  /**
   * The AI triage agent's verdict and why (backend `app/ai/agent/triage.py`).
   * Absent when the agent did not look at the finding: no AI key, a
   * credential or dependency finding, or its budget ran out.
   */
  agent_verdict?: AgentVerdict | null;
  agent_rationale?: string | null;
  agent_confidence?: number | null;
  /** Found by the triage agent; no scanner reported it. */
  agent_reported?: boolean;

  /**
   * Left out of the risk score and the report: ruled not exploitable by AI
   * triage, or suppressed by a person. Only returned when findings are
   * requested with `includeSuppressed`.
   */
  suppressed?: boolean;
  suppressed_reason?: string | null;

  /**
   * Where the finding sits on the scan's architecture map: a component id
   * (contains `:`, e.g. `"billing-api:InvoiceService"`) or a service id.
   * Null when the scan has no map or the finding has no place on it.
   */
  arch_node_id?: string | null;

  /**
   * Team workflow, kept for the repository across scans (backend
   * `tracking_service.py`). Absent from older API responses: read as "open"
   * and unassigned. `status_reopened`: marked fixed, but a later scan of the
   * default branch still found it.
   */
  status?: FindingStatus;
  assignee?: FindingAssignee | null;
  status_reopened?: boolean;
}

export type FindingStatus = "open" | "in_progress" | "fixed";

export interface FindingAssignee {
  id: string;
  name: string;
}

/**
 * `PATCH /scans/{id}/findings/{fid}/tracking`. Leave a field out to keep it;
 * `assignee_id: null` unassigns.
 */
export interface FindingTrackingPatch {
  status?: FindingStatus;
  assignee_id?: string | null;
}

/**
 * `GET /scans/{id}/architecture`: the map ArchLens built for the scan.
 * `model` is ArchLens's own model, typed only as far as Vemirix reads it; the
 * viewer (public/archlens) reads the rest. Paths are relative to the repo.
 */
export interface ArchitectureMap {
  scan_id: string;
  archlens_version: string | null;
  model: ArchLensModel;
}

export interface ArchLensModel {
  meta: { mode: "single" | "system"; name?: string; version?: string; [k: string]: unknown };
  services: { id: string; name?: string; root?: string; [k: string]: unknown }[];
  nodes: {
    id: string;
    service?: string;
    category: "component" | "external" | "actor" | string;
    name?: string;
    label?: string;
    file?: string;
    line?: number;
    [k: string]: unknown;
  }[];
  findings?: ArchLensFinding[];
  [k: string]: unknown;
}

/** One finding on the map, as the ArchLens viewer reads it. */
export interface ArchLensFinding {
  id?: string;
  rule: string;
  severity: "error" | "warn" | "info";
  title: string;
  message: string;
  node?: string;
  service?: string;
  component?: string;
  method?: string;
  file?: string;
  line?: number | null;
  /** "security" for Vemirix's own findings; absent for ArchLens's logic checks. */
  kind?: "security";
  category?: string;
  source?: string;
  [k: string]: unknown;
}

export type AgentVerdict =
  | "exploitable"
  | "needs_review"
  | "not_exploitable"
  | "duplicate";

/**
 * `ai_usage_service.py :: get_usage_summary`.
 *
 * Tokens and call counts only — the backend does not price calls, so there is
 * no cost figure to show. `by_task` is a flat list keyed by (provider, task),
 * not a nested object.
 */
export interface UsageRow {
  provider: string;
  task_name: string;
  calls: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface UsageSummary {
  workspace_id: string;
  by_task: UsageRow[];
  total_calls: number;
  total_tokens: number;
}

export interface HealthResponse {
  status: string;
  version: string;
  app: string;
}

// ── Errors ─────────────────────────────────────────────────────────────────

/** Every backend error is `{ "detail": "..." }` (see `app/core/errors.py`). */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  /** The backend's machine-readable `error` field, when it sent one. */
  readonly code: string | null;

  constructor(status: number, detail: string, code: string | null = null) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.code = code;
  }

  /** True when the caller should re-authenticate rather than retry. */
  get isAuthError(): boolean {
    return this.status === 401;
  }

  /**
   * The Vemirix session is fine but the GitHub grant behind it has lapsed
   * (expired, revoked, or never made). Fixed by signing in with GitHub again,
   * not by signing out.
   */
  get needsGithub(): boolean {
    return this.code === GITHUB_REAUTH;
  }
}

/** `error` code the backend sends when the GitHub grant needs renewing. */
export const GITHUB_REAUTH = "github_reauth_required";

export interface WorkspaceWebhook {
  url: string | null;
  secret: string | null;
}

// ── Activity log ───────────────────────────────────────────────────────────

/** `activity_service.CATEGORIES`. */
export type ActivityCategory = "auth" | "member" | "repo" | "scan" | "finding" | "settings";

/** `activity.py :: ActivityEventOut`. */
export interface ActivityEvent {
  id: string;
  at: string;
  /** e.g. `repo.connected`, `finding.dismissed`. */
  action: string;
  category: ActivityCategory;
  /** What happened, without the actor: "connected acme/api". */
  summary: string;
  actor: {
    /** `api_key`: an API key or AI connector acting as the user in `id`. */
    kind: "user" | "api_key" | "system";
    id: string | null;
    name: string;
  };
  target: { type: string; id: string | null; name: string | null } | null;
  details: Record<string, unknown>;
}

/** `activity.py :: ActivityPageOut`. */
export interface ActivityPage {
  events: ActivityEvent[];
  /** Pass as `before` for the next, older page; null on the last page. */
  next_cursor: string | null;
}
