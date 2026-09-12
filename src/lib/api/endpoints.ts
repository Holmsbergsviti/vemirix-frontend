/**
 * The API surface the UI actually calls.
 *
 * Each function maps 1:1 to an endpoint in `docs/api.md`. When DEMO_MODE is on,
 * calls are served from `mock.ts` instead of the network — including a small
 * state machine that walks a demo scan through pending → running → completed,
 * so the polling UI is exercised for real.
 */
import { DEMO_MODE, API_V1 } from "./config";
import { fetchReportUrl, request } from "./client";
import { tokenStore } from "./tokens";
import * as fixtures from "./mock";
import type {
  Finding,
  GithubRepo,
  HealthResponse,
  Repo,
  ScanJob,
  ScanMode,
  TokenPair,
  UsageSummary,
  User,
  Workspace,
  WorkspaceMember,
  WorkspaceRole,
} from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── Demo-mode scan state machine ───────────────────────────────────────────

const demoScanState = new Map<string, { createdAt: number; job: ScanJob }>();

/** A demo scan takes ~9s: 3s pending, 6s running. */
function advanceDemoScan(id: string): ScanJob | null {
  const entry = demoScanState.get(id);
  if (!entry) return null;

  const elapsed = Date.now() - entry.createdAt;
  const job = entry.job;

  if (elapsed < 3_000) return { ...job, status: "pending" };
  if (elapsed < 9_000) {
    return { ...job, status: "running", started_at: new Date(entry.createdAt + 3000).toISOString() };
  }

  const finished: ScanJob = {
    ...job,
    status: "completed",
    started_at: new Date(entry.createdAt + 3000).toISOString(),
    finished_at: new Date(entry.createdAt + 9000).toISOString(),
    risk_score: 74,
    findings_count: fixtures.demoFindings.length,
    critical_count: fixtures.demoFindings.filter((f) => f.severity === "critical").length,
    high_count: fixtures.demoFindings.filter((f) => f.severity === "high").length,
  };
  entry.job = finished;
  return finished;
}

// ── Auth ───────────────────────────────────────────────────────────────────

export const auth = {
  async register(input: {
    email: string;
    password: string;
    display_name?: string;
  }): Promise<User> {
    if (DEMO_MODE) {
      await sleep(500);
      return { ...fixtures.demoUser, email: input.email, display_name: input.display_name ?? null };
    }
    return request<User>("/auth/register", {
      method: "POST",
      body: input,
      anonymous: true,
    });
  },

  async login(email: string, password: string): Promise<TokenPair> {
    if (DEMO_MODE) {
      await sleep(600);
      const pair: TokenPair = {
        access_token: "demo.access.token",
        refresh_token: "demo.refresh.token",
        token_type: "bearer",
      };
      tokenStore.set(pair.access_token, pair.refresh_token);
      return pair;
    }
    const pair = await request<TokenPair>("/auth/login", {
      method: "POST",
      body: { email, password },
      anonymous: true,
    });
    tokenStore.set(pair.access_token, pair.refresh_token);
    return pair;
  },

  /** Full-page redirect into the backend's GitHub OAuth handshake. */
  githubAuthorizeUrl(): string {
    return `${API_V1}/auth/github/authorize`;
  },

  async exchangeGithubCode(code: string): Promise<TokenPair> {
    const pair = await request<TokenPair>(
      `/auth/github/callback?code=${encodeURIComponent(code)}`,
      { anonymous: true },
    );
    tokenStore.set(pair.access_token, pair.refresh_token);
    return pair;
  },

  async logout(): Promise<void> {
    if (!DEMO_MODE) {
      try {
        await request<void>("/auth/logout", { method: "POST" });
      } catch {
        /* logging out locally matters more than the server round-trip */
      }
    }
    tokenStore.clear();
  },
};

// ── Users ──────────────────────────────────────────────────────────────────

export const users = {
  async me(): Promise<User> {
    if (DEMO_MODE) {
      await sleep(200);
      return fixtures.demoUser;
    }
    return request<User>("/users/me");
  },

  async update(input: { display_name?: string; avatar_url?: string }): Promise<User> {
    if (DEMO_MODE) {
      await sleep(300);
      return { ...fixtures.demoUser, ...input };
    }
    return request<User>("/users/me", { method: "PATCH", body: input });
  },
};

// ── Workspaces ─────────────────────────────────────────────────────────────

export const workspaces = {
  async list(): Promise<Workspace[]> {
    if (DEMO_MODE) {
      await sleep(220);
      return fixtures.demoWorkspaces;
    }
    return request<Workspace[]>("/workspaces");
  },

  async get(id: string): Promise<Workspace> {
    if (DEMO_MODE) {
      await sleep(160);
      return fixtures.demoWorkspaces.find((w) => w.id === id) ?? fixtures.demoWorkspaces[0];
    }
    return request<Workspace>(`/workspaces/${id}`);
  },

  async members(id: string): Promise<WorkspaceMember[]> {
    if (DEMO_MODE) {
      await sleep(220);
      return fixtures.demoMembers;
    }
    return request<WorkspaceMember[]>(`/workspaces/${id}/members`);
  },

  async invite(id: string, email: string, role: WorkspaceRole): Promise<WorkspaceMember> {
    if (DEMO_MODE) {
      await sleep(400);
      return { user_id: `usr_${Date.now()}`, email, display_name: null, avatar_url: null, role };
    }
    return request<WorkspaceMember>(`/workspaces/${id}/members`, {
      method: "POST",
      body: { email, role },
    });
  },

  async usage(id: string): Promise<UsageSummary> {
    if (DEMO_MODE) {
      await sleep(280);
      return fixtures.demoUsage;
    }
    return request<UsageSummary>(`/workspaces/${id}/usage`);
  },
};

// ── GitHub ─────────────────────────────────────────────────────────────────

export const github = {
  async repos(): Promise<GithubRepo[]> {
    if (DEMO_MODE) {
      await sleep(500);
      return fixtures.demoGithubRepos;
    }
    return request<GithubRepo[]>("/github/repos");
  },
};

// ── Repos ──────────────────────────────────────────────────────────────────

export const repos = {
  async list(workspaceId: string): Promise<Repo[]> {
    if (DEMO_MODE) {
      await sleep(280);
      return fixtures.demoRepos;
    }
    return request<Repo[]>(`/workspaces/${workspaceId}/repos`);
  },

  async get(workspaceId: string, repoId: string): Promise<Repo> {
    if (DEMO_MODE) {
      await sleep(180);
      const found = fixtures.demoRepos.find((r) => r.id === repoId);
      if (!found) throw new Error("Repository not found");
      return found;
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos/${repoId}`);
  },

  async attach(workspaceId: string, gh: GithubRepo): Promise<Repo> {
    if (DEMO_MODE) {
      await sleep(600);
      return {
        id: `repo_${gh.id}`,
        workspace_id: workspaceId,
        github_repo_id: gh.id,
        owner: gh.owner.login,
        name: gh.name,
        full_name: gh.full_name,
        private: gh.private,
        default_branch: gh.default_branch,
        created_at: new Date().toISOString(),
        last_scan_at: null,
        last_risk_score: null,
      };
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos`, {
      method: "POST",
      body: {
        github_repo_id: gh.id,
        owner: gh.owner.login,
        name: gh.name,
        full_name: gh.full_name,
        private: gh.private,
        default_branch: gh.default_branch,
      },
    });
  },

  async detach(workspaceId: string, repoId: string): Promise<void> {
    if (DEMO_MODE) {
      await sleep(300);
      return;
    }
    return request<void>(`/workspaces/${workspaceId}/repos/${repoId}`, {
      method: "DELETE",
    });
  },

  async scans(workspaceId: string, repoId: string): Promise<ScanJob[]> {
    if (DEMO_MODE) {
      await sleep(260);
      const live = [...demoScanState.values()]
        .map((e) => advanceDemoScan(e.job.id))
        .filter((s): s is ScanJob => !!s && s.repo_id === repoId);
      return [...live, ...fixtures.demoScans.filter((s) => s.repo_id === repoId)];
    }
    return request<ScanJob[]>(`/workspaces/${workspaceId}/repos/${repoId}/scans`);
  },
};

// ── Scans ──────────────────────────────────────────────────────────────────

export const scans = {
  async create(repoId: string, mode: ScanMode = "safe"): Promise<ScanJob> {
    if (DEMO_MODE) {
      await sleep(450);
      const id = `scan_${Math.random().toString(36).slice(2, 6)}`;
      const job: ScanJob = {
        id,
        repo_id: repoId,
        status: "pending",
        mode,
        risk_score: null,
        findings_count: null,
        critical_count: null,
        high_count: null,
        commit_hash: Math.random().toString(16).slice(2, 9),
        branch: "main",
        started_at: null,
        finished_at: null,
        error_message: null,
        created_at: new Date().toISOString(),
      };
      demoScanState.set(id, { createdAt: Date.now(), job });
      return job;
    }
    return request<ScanJob>("/scans", { method: "POST", body: { repo_id: repoId, mode } });
  },

  async get(scanId: string): Promise<ScanJob> {
    if (DEMO_MODE) {
      await sleep(200);
      const live = advanceDemoScan(scanId);
      if (live) return live;
      const found = fixtures.demoScans.find((s) => s.id === scanId);
      if (!found) throw new Error("Scan not found");
      return found;
    }
    return request<ScanJob>(`/scans/${scanId}`);
  },

  async cancel(scanId: string): Promise<ScanJob> {
    if (DEMO_MODE) {
      await sleep(300);
      const entry = demoScanState.get(scanId);
      if (entry) {
        entry.job = { ...entry.job, status: "cancelled" };
        demoScanState.delete(scanId);
        return entry.job;
      }
      throw new Error("Scan not found");
    }
    return request<ScanJob>(`/scans/${scanId}/cancel`, { method: "POST" });
  },

  async findings(scanId: string): Promise<Finding[]> {
    if (DEMO_MODE) {
      await sleep(380);
      return fixtures.demoFindings;
    }
    return request<Finding[]>(`/scans/${scanId}/findings`);
  },

  reportUrl: fetchReportUrl,
};

// ── Health ─────────────────────────────────────────────────────────────────

export async function health(): Promise<HealthResponse> {
  if (DEMO_MODE) return { status: "ok", version: "0.1.0", app: "Vemirix" };
  const res = await fetch(`${API_V1.replace("/api/v1", "")}/health`);
  return (await res.json()) as HealthResponse;
}

export const api = { auth, users, workspaces, github, repos, scans, health };
