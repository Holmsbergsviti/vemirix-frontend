/**
 * Wire types for the Vemirix API (`/api/v1`).
 *
 * These mirror `docs/api.md` and the SQLAlchemy models in the backend repo.
 * When the backend changes, change this file first — everything else is typed
 * off it, so the compiler will point at every screen that needs updating.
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
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** `app/models/scan_job.py` — pending → running → terminal */
export type ScanStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type ScanMode = "safe" | "aggressive";

export type WorkspaceRole = "owner" | "admin" | "member";

/** `app/ai/risk_score.py :: _label` */
export type RiskLabel = "Critical" | "High" | "Moderate" | "Low" | "Minimal";

// ── Resources ──────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
}

export interface Workspace {
  id: string;
  name: string;
  slug?: string;
  is_personal?: boolean;
  role?: WorkspaceRole;
  created_at?: string;
}

export interface WorkspaceMember {
  user_id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  role: WorkspaceRole;
}

/** A repo attached to a workspace. */
export interface Repo {
  id: string;
  workspace_id: string;
  github_repo_id: number;
  owner: string;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  created_at?: string;
  /** Convenience fields the dashboard uses when the API supplies them. */
  last_scan_at?: string | null;
  last_risk_score?: number | null;
}

/** A repo as GitHub returns it, before it is attached. */
export interface GithubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string; avatar_url?: string };
  private: boolean;
  default_branch: string;
  description?: string | null;
  language?: string | null;
  updated_at?: string;
}

export interface ScanJob {
  id: string;
  repo_id: string;
  status: ScanStatus;
  mode: ScanMode;
  risk_score: number | null;
  findings_count: number | null;
  critical_count: number | null;
  high_count: number | null;
  commit_hash: string | null;
  branch: string | null;
  started_at: string | null;
  finished_at: string | null;
  error_message: string | null;
  created_at: string;
}

export interface Finding {
  id: string;
  category: Category;
  severity: Severity;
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
  suppressed?: boolean;
  suppressed_reason?: string | null;

  /**
   * Phase v3 (triage agent) — not yet emitted by the backend.
   * The findings table renders these when present and stays quiet when absent,
   * so turning the agent on is an additive change, not a redesign.
   */
  agent_verdict?: AgentVerdict | null;
  agent_rationale?: string | null;
  agent_confidence?: number | null;
}

export type AgentVerdict =
  | "exploitable"
  | "needs_review"
  | "not_exploitable"
  | "duplicate";

export interface UsageBucket {
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
  calls?: number;
}

export interface UsageSummary {
  total_prompt_tokens: number;
  total_completion_tokens: number;
  total_cost_usd: number;
  by_provider: Record<string, UsageBucket>;
  by_task: Record<string, UsageBucket>;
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

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }

  /** True when the caller should re-authenticate rather than retry. */
  get isAuthError(): boolean {
    return this.status === 401;
  }
}
