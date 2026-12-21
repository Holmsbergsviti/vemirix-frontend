/**
 * The API surface the UI actually calls.
 *
 * Each function maps 1:1 to an endpoint in `vemirix-backend/app/api/v1/`.
 * Where the API's shape is awkward, the awkwardness is absorbed here rather
 * than leaking into components — the attach-repo `private` / `is_private`
 * asymmetry, the GitHub owner login that has to be split out of `full_name`,
 * and the two different scan shapes.
 *
 * When demo mode is on (see `lib/demo.ts`), calls are served from `mock.ts` instead of the network,
 * including a small state machine that walks a demo scan through
 * queued → running → succeeded, so the polling UI is exercised for real.
 */
import { API_V1 } from "./config";
import { exitDemo, isDemo, isTabDemo } from "../demo";
import { fetchReportUrl, request } from "./client";
import { tokenStore } from "./tokens";
import * as fixtures from "./mock";
import demoArchitecture from "./demo-architecture.json";
import { buildTrend } from "../trend";
import { layoutOrder } from "../repo-layout";
import {
  ApiError,
  githubRepoOwner,
  type ArchitectureMap,
  type AuthResponse,
  type Branch,
  type Dismissal,
  type DismissKind,
  type FindingChange,
  type Finding,
  type GithubAuthorizeResponse,
  type GithubRepo,
  type HealthResponse,
  type Repo,
  type ScanSchedule,
  type PrCheckMode,
  type FixAttempt,
  type GitHubAppInfo,
  type WorkspaceWebhook,
  type ScanComparison,
  type RepoLatestScan,
  type RepoLayoutPatch,
  type ScanJob,
  type ScanJobSummary,
  type ScanMode,
  type ScanModeInfo,
  type VerifiedDomain,
  type TokenPair,
  type TrendPoint,
  type UsageSummary,
  type User,
  type InvitePreview,
  type InviteResult,
  type Workspace,
  type WorkspaceInvite,
  type WorkspaceMember,
  type FindingTrackingPatch,
  type WorkspaceRole,
} from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Where the OAuth `state` is parked between leaving for GitHub and coming back. */
const OAUTH_STATE_KEY = "vemirix.oauth_state";

// ── Demo-mode scan state machine ───────────────────────────────────────────

const demoScanState = new Map<string, { createdAt: number; job: ScanJob }>();

/** A demo scan takes ~9s: 3s queued, 6s running. */
function advanceDemoScan(id: string): ScanJob | null {
  const entry = demoScanState.get(id);
  if (!entry) return null;

  const elapsed = Date.now() - entry.createdAt;
  const job = entry.job;
  if (job.status === "cancelled") return job;

  if (elapsed < 3_000) return { ...job, status: "queued" };
  if (elapsed < 9_000) {
    return {
      ...job,
      status: "running",
      started_at: new Date(entry.createdAt + 3_000).toISOString(),
    };
  }

  const f = fixtures.demoFindings.filter((x) => !x.suppressed);
  const finished: ScanJob = {
    ...job,
    status: "succeeded",
    started_at: new Date(entry.createdAt + 3_000).toISOString(),
    finished_at: new Date(entry.createdAt + 9_000).toISOString(),
    // What app/ai/risk_score.py returns for these counts under SCORE_VERSION 2.
    risk_score: 97,
    score_version: 2,
    findings_count: f.length,
    critical_count: f.filter((x) => x.severity === "critical").length,
    high_count: f.filter((x) => x.severity === "high").length,
    medium_count: f.filter((x) => x.severity === "medium").length,
    low_count: f.filter((x) => x.severity === "low").length,
    info_count: f.filter((x) => x.severity === "info").length,
  };
  entry.job = finished;
  return finished;
}

/** The reduced shape the scan-history endpoint returns. */
function toSummary(job: ScanJob): ScanJobSummary {
  return {
    id: job.id,
    status: job.status,
    risk_score: job.risk_score,
    score_version: job.score_version,
    findings_count: job.findings_count,
    critical_count: job.critical_count,
    high_count: job.high_count,
    medium_count: job.medium_count,
    low_count: job.low_count,
    commit_hash: job.commit_hash,
    branch: job.branch,
    created_at: job.created_at,
    finished_at: job.finished_at,
  };
}

// ── Demo-mode repository layout ────────────────────────────────────────────

/** Repositories as the demo visitor has arranged them. */
const demoRepoState: Repo[] = fixtures.demoRepos.map((r) => ({ ...r }));

function demoRepoScans(repoId: string): ScanJob[] {
  const live = [...demoScanState.values()]
    .filter((e) => e.job.repo_id === repoId)
    .map((e) => advanceDemoScan(e.job.id))
    .filter((s): s is ScanJob => !!s);
  return [...live, ...fixtures.demoScans.filter((s) => s.repo_id === repoId)];
}

function demoListRow(r: Repo): Repo {
  const scans = demoRepoScans(r.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const latest = scans.find((s) => s.status === "succeeded");
  const toLatest = (j: ScanJob): RepoLatestScan => ({
    id: j.id,
    risk_score: j.risk_score,
    score_version: j.score_version,
    findings_count: j.findings_count,
    critical_count: j.critical_count,
    high_count: j.high_count,
    medium_count: j.medium_count,
    low_count: j.low_count,
    branch: j.branch,
    created_at: j.created_at,
    finished_at: j.finished_at,
  });
  return {
    ...r,
    latest_scan: latest ? toLatest(latest) : null,
    scanning: scans.some((s) => s.status === "queued" || s.status === "running"),
    trend: r.trend,
  };
}

function demoRepoList(): Repo[] {
  return [...demoRepoState].sort(layoutOrder).map(demoListRow);
}

function cleanGroup(name: string | null | undefined): string | null {
  const g = (name ?? "").split(/\s+/).filter(Boolean).join(" ");
  return g ? g.slice(0, 80) : null;
}

function applyDemoLayout(ids: string[], patch: RepoLayoutPatch) {
  for (const id of ids) {
    const r = demoRepoState.find((x) => x.id === id);
    if (!r) throw new Error("Repository not found");
    if (patch.pinned !== undefined) r.pinned = patch.pinned;
    if ("group" in patch) r.group = cleanGroup(patch.group);
  }
}

// ── Demo-mode dismissals ───────────────────────────────────────────────────

/** Findings as the demo visitor has changed them, so Dismiss can be tried. */
const demoFindingState: Finding[] = fixtures.demoFindings.map((f) => ({ ...f }));

/** Demo-mode fixes, newest first; each walks queued → running → succeeded by age. */
const demoFixState: { scanId: string; findingId: string; startedAt: number }[] = [];

function demoFix({ findingId, startedAt }: (typeof demoFixState)[number]): FixAttempt {
  const age = Date.now() - startedAt;
  const status = age < 1500 ? "queued" : age < 6000 ? "running" : "succeeded";
  const base: FixAttempt = {
    id: `fix_${startedAt}`,
    finding_id: findingId,
    status,
    verification: null,
    base_branch: "main",
    branch: null,
    pr_number: null,
    pr_url: null,
    summary: null,
    diff: null,
    error_message: null,
    created_at: new Date(startedAt).toISOString(),
    finished_at: null,
  };
  if (status !== "succeeded") return base;
  const finished_at = new Date(startedAt + 6000).toISOString();
  // One worked example; the rest say plainly that the demo has no fix for them.
  if (findingId !== fixtures.demoFixResult.finding_id) {
    return {
      ...base,
      status: "failed",
      error_message: "The demo only has a sample fix for the SQL query finding.",
      finished_at,
    };
  }
  return { ...base, ...fixtures.demoFixResult, finished_at };
}
const demoDismissals: Dismissal[] = [];

const DISMISS_LABEL: Record<DismissKind, string> = {
  false_positive: "a false positive",
  accepted_risk: "an accepted risk",
};

/** The demo scan with its counts recomputed from what still counts. */
function demoRescored(scanId: string): ScanJob {
  const base =
    demoScanState.get(scanId)?.job ??
    fixtures.demoScans.find((s) => s.id === scanId) ??
    fixtures.demoScans[0];
  const counted = demoFindingState.filter((f) => !f.suppressed);
  const n = (sev: Finding["severity"]) => counted.filter((f) => f.severity === sev).length;
  return {
    ...base,
    findings_count: counted.length,
    critical_count: n("critical"),
    high_count: n("high"),
    medium_count: n("medium"),
    low_count: n("low"),
    info_count: n("info"),
  };
}

// ── Auth ───────────────────────────────────────────────────────────────────

/**
 * Signing in for real ends a demo opened from /demo, so the dashboard that
 * follows shows the visitor's own data instead of the fixtures.
 */
function leaveTabDemo(): void {
  if (isTabDemo()) exitDemo();
}

function storeAuth(res: AuthResponse): AuthResponse {
  tokenStore.set(res.tokens.access_token, res.tokens.refresh_token);
  return res;
}

export const auth = {
  /** `POST /auth/register` → 201 `AuthResponse`. Signs you in as a side effect. */
  async register(input: {
    email: string;
    password: string;
    display_name?: string;
  }): Promise<AuthResponse> {
    leaveTabDemo();
    if (isDemo()) {
      await sleep(500);
      return storeAuth(
        fixtures.demoAuthResponse({
          email: input.email,
          display_name: input.display_name ?? null,
          is_new: true,
        }),
      );
    }
    return storeAuth(
      await request<AuthResponse>("/auth/register", {
        method: "POST",
        body: input,
        anonymous: true,
      }),
    );
  },

  /** `POST /auth/login` → `AuthResponse` (not a bare token pair). */
  async login(email: string, password: string): Promise<AuthResponse> {
    leaveTabDemo();
    if (isDemo()) {
      await sleep(600);
      return storeAuth(fixtures.demoAuthResponse({ email }));
    }
    return storeAuth(
      await request<AuthResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
        anonymous: true,
      }),
    );
  },

  /**
   * `GET /auth/github/authorize` returns `{ url, state }` as JSON — it does
   * *not* redirect. So this fetches the URL and then navigates, rather than
   * linking straight at the endpoint (which would render JSON in the browser).
   */
  async startGithubOAuth(): Promise<void> {
    leaveTabDemo();
    if (isDemo()) {
      await sleep(400);
      window.location.assign("/app");
      return;
    }
    const { url, state } = await request<GithubAuthorizeResponse>(
      "/auth/github/authorize",
      { anonymous: true },
    );
    try {
      window.sessionStorage.setItem(OAUTH_STATE_KEY, state);
    } catch {
      /* Storage blocked. The backend verifies the state signature either way;
         this copy only adds a second, client-side check. */
    }
    window.location.assign(url);
  },

  /**
   * `GET /auth/github/callback?code=…&state=…` → `AuthResponse`.
   *
   * `state` is mandatory. The backend verifies it was issued by the backend and
   * has not expired; this call also compares it against the value stashed when
   * the handshake began, so a callback URL that arrived from somewhere other
   * than this browser's own sign-in is rejected before any code is exchanged.
   */
  async exchangeGithubCode(code: string, state: string): Promise<AuthResponse> {
    leaveTabDemo();
    let expected: string | null = null;
    let storageReadable = true;
    try {
      expected = window.sessionStorage.getItem(OAUTH_STATE_KEY);
    } catch {
      // Unreadable storage: only the server-side check is left.
      storageReadable = false;
    }
    // A missing state is refused too. That is the login-CSRF case: a link
    // carrying someone else's valid code and state, opened in a browser that
    // never started a sign-in, would otherwise sign the victim into the
    // sender's account. The backend's state is signed but not tied to this
    // browser, so this comparison is the defence.
    if (storageReadable && expected !== state) {
      throw new ApiError(
        400,
        "This sign-in did not start in this browser. Please sign in again.",
      );
    }
    try {
      window.sessionStorage.removeItem(OAUTH_STATE_KEY);
    } catch {
      /* nothing to clean up */
    }

    return storeAuth(
      await request<AuthResponse>(
        `/auth/github/callback?code=${encodeURIComponent(code)}` +
          `&state=${encodeURIComponent(state)}`,
        { anonymous: true },
      ),
    );
  },

  /**
   * `POST /auth/logout` → 204.
   *
   * The backend revokes the session server-side. A failure (already expired,
   * offline) is ignored: clearing local storage still signs this tab out.
   */
  async logout(): Promise<void> {
    if (isTabDemo()) {
      // The public demo never signed in, and a real session may be parked in
      // localStorage from another tab: leave it alone.
      exitDemo();
      return;
    }
    if (!isDemo()) {
      try {
        await request<void>("/auth/logout", { method: "POST" });
      } catch {
        /* logging out locally matters more than the round-trip */
      }
    }
    tokenStore.clear();
  },

  /**
   * `POST /auth/logout-all` → 204: revoke every session of this account, on
   * every device. Throws, and keeps this tab signed in, if the API refused:
   * the person must learn that the other devices were not signed out.
   */
  async logoutAll(): Promise<void> {
    if (isDemo()) {
      await auth.logout();
      return;
    }
    await request<void>("/auth/logout-all", { method: "POST" });
    tokenStore.clear();
  },

  /** `POST /auth/refresh` → `TokenPair`. Used by the client on a 401. */
  async refresh(refresh_token: string): Promise<TokenPair> {
    return request<TokenPair>("/auth/refresh", {
      method: "POST",
      body: { refresh_token },
      anonymous: true,
    });
  },
};

// ── Users ──────────────────────────────────────────────────────────────────

export const users = {
  async me(): Promise<User> {
    if (isDemo()) {
      await sleep(200);
      return fixtures.demoUser;
    }
    return request<User>("/users/me");
  },

  async update(input: {
    display_name?: string;
    avatar_url?: string;
  }): Promise<User> {
    if (isDemo()) {
      await sleep(300);
      return { ...fixtures.demoUser, ...input };
    }
    return request<User>("/users/me", { method: "PATCH", body: input });
  },
};

// ── Workspaces ─────────────────────────────────────────────────────────────

export const workspaces = {
  async list(): Promise<Workspace[]> {
    if (isDemo()) {
      await sleep(220);
      return fixtures.demoWorkspaces;
    }
    return request<Workspace[]>("/workspaces");
  },

  async get(id: string): Promise<Workspace> {
    if (isDemo()) {
      await sleep(160);
      return (
        fixtures.demoWorkspaces.find((w) => w.id === id) ??
        fixtures.demoWorkspaces[0]
      );
    }
    return request<Workspace>(`/workspaces/${id}`);
  },

  async members(id: string): Promise<WorkspaceMember[]> {
    if (isDemo()) {
      await sleep(220);
      return [...demoMemberState];
    }
    return request<WorkspaceMember[]>(`/workspaces/${id}/members`);
  },

  /**
   * `POST /workspaces/{id}/members`. The body field is `user_email`, and the
   * role pattern excludes `owner` — you cannot invite someone as an owner.
   */
  async invite(
    id: string,
    userEmail: string,
    role: Exclude<WorkspaceRole, "owner">,
  ): Promise<WorkspaceMember> {
    if (isDemo()) {
      await sleep(400);
      return {
        user_id: `usr_${Date.now()}`,
        email: userEmail,
        display_name: null,
        role,
      };
    }
    return request<WorkspaceMember>(`/workspaces/${id}/members`, {
      method: "POST",
      body: { user_email: userEmail, role },
    });
  },

  async updateRole(
    id: string,
    userId: string,
    role: Exclude<WorkspaceRole, "owner">,
  ): Promise<WorkspaceMember> {
    if (isDemo()) {
      await sleep(300);
      const m = demoMemberState.find((x) => x.user_id === userId)!;
      m.role = role;
      return { ...m };
    }
    return request<WorkspaceMember>(`/workspaces/${id}/members/${userId}`, {
      method: "PATCH",
      body: { role },
    });
  },

  /**
   * `POST /workspaces/{id}/invites`. Someone with an account is added at
   * once (`member`); anyone else gets a link to accept (`invite.url`).
   */
  async createInvite(
    id: string,
    email: string,
    role: Exclude<WorkspaceRole, "owner">,
  ): Promise<InviteResult> {
    if (isDemo()) {
      await sleep(420);
      const address = email.trim().toLowerCase();
      if (address.endsWith("@example.com")) {
        const member: WorkspaceMember = {
          user_id: `usr_${Date.now()}`,
          email: address,
          display_name: null,
          role,
        };
        demoMemberState.push(member);
        return { member, invite: null };
      }
      const invite: WorkspaceInvite = {
        id: `inv_${Date.now()}`,
        email: address,
        role,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
        url: `${window.location.origin}/app/invite/demo-${Math.random().toString(36).slice(2, 10)}`,
      };
      demoInviteState.unshift({ ...invite, url: null });
      return { member: null, invite };
    }
    return request<InviteResult>(`/workspaces/${id}/invites`, {
      method: "POST",
      body: { email, role },
    });
  },

  /** `GET /workspaces/{id}/invites` — pending only. Owner or admin. */
  async invites(id: string): Promise<WorkspaceInvite[]> {
    if (isDemo()) {
      await sleep(200);
      return [...demoInviteState];
    }
    return request<WorkspaceInvite[]>(`/workspaces/${id}/invites`);
  },

  async revokeInvite(id: string, inviteId: string): Promise<void> {
    if (isDemo()) {
      await sleep(250);
      const i = demoInviteState.findIndex((x) => x.id === inviteId);
      if (i >= 0) demoInviteState.splice(i, 1);
      return;
    }
    await request<void>(`/workspaces/${id}/invites/${inviteId}`, { method: "DELETE" });
  },

  /** Remove a member (owner or admin), or leave (your own user id). */
  async removeMember(id: string, userId: string): Promise<void> {
    if (isDemo()) {
      await sleep(250);
      const i = demoMemberState.findIndex((x) => x.user_id === userId);
      if (i >= 0) demoMemberState.splice(i, 1);
      return;
    }
    await request<void>(`/workspaces/${id}/members/${userId}`, { method: "DELETE" });
  },

  /** `GET /invites/{token}` — what an invitation link is for. */
  async previewInvite(token: string): Promise<InvitePreview> {
    if (isDemo()) {
      await sleep(300);
      return {
        workspace_id: "ws_acme",
        workspace_name: "Acme Platform",
        role: "member",
        email: "you@example.com",
        invited_by: "Sara Lind",
        expires_at: new Date(Date.now() + 6 * 24 * 3600_000).toISOString(),
        already_member: false,
      };
    }
    return request<InvitePreview>(`/invites/${encodeURIComponent(token)}`);
  },

  /** `POST /invites/{token}/accept` → the workspace just joined. */
  async acceptInvite(token: string): Promise<Workspace> {
    if (isDemo()) {
      await sleep(400);
      return fixtures.demoWorkspaces[fixtures.demoWorkspaces.length - 1];
    }
    return request<Workspace>(`/invites/${encodeURIComponent(token)}/accept`, {
      method: "POST",
    });
  },

  async usage(id: string): Promise<UsageSummary> {
    if (isDemo()) {
      await sleep(280);
      return fixtures.demoUsage;
    }
    return request<UsageSummary>(`/workspaces/${id}/usage`);
  },

  /** `GET /workspaces/{id}/trends?days=` → one point per UTC day, oldest first. */
  async trends(id: string, days: number): Promise<TrendPoint[]> {
    if (isDemo()) {
      await sleep(240);
      return buildTrend(fixtures.demoScans, days);
    }
    return request<TrendPoint[]>(`/workspaces/${id}/trends?days=${days}`);
  },
};

// ── GitHub ─────────────────────────────────────────────────────────────────

export const webhooks = {
  /** `GET /workspaces/{id}/webhook`: the one webhook that hears about new critical and high findings. */
  async get(workspaceId: string): Promise<WorkspaceWebhook> {
    if (isDemo()) {
      await sleep(200);
      return { ...demoWebhook };
    }
    return request<WorkspaceWebhook>(`/workspaces/${workspaceId}/webhook`);
  },

  /** `PUT`: https only. Returns a fresh signing secret. */
  async set(workspaceId: string, url: string): Promise<WorkspaceWebhook> {
    if (isDemo()) {
      await sleep(300);
      if (!url.startsWith("https://")) throw new ApiError(400, "Webhook must use https");
      demoWebhook = { url, secret: "whsec_demo_" + Math.random().toString(36).slice(2, 12) };
      return { ...demoWebhook };
    }
    return request<WorkspaceWebhook>(`/workspaces/${workspaceId}/webhook`, {
      method: "PUT",
      body: { url },
    });
  },

  async clear(workspaceId: string): Promise<void> {
    if (isDemo()) {
      await sleep(200);
      demoWebhook = { url: null, secret: null };
      return;
    }
    await request<unknown>(`/workspaces/${workspaceId}/webhook`, { method: "DELETE" });
  },

  /** Sends a sample event so you can see it arrive. */
  async test(workspaceId: string): Promise<{ status: number; ok: boolean }> {
    if (isDemo()) {
      await sleep(500);
      return { status: 200, ok: true };
    }
    return request<{ status: number; ok: boolean }>(`/workspaces/${workspaceId}/webhook/test`, {
      method: "POST",
    });
  },
};

let demoWebhook: WorkspaceWebhook = { url: null, secret: null };

export const github = {
  /** `GET /github/repos?page=&per_page=` — paginated by GitHub. */
  async repos(page = 1, perPage = 50): Promise<GithubRepo[]> {
    if (isDemo()) {
      await sleep(500);
      return fixtures.demoGithubRepos;
    }
    return request<GithubRepo[]>(
      `/github/repos?page=${page}&per_page=${perPage}`,
    );
  },

  /** `GET /github/app` — whether automatic PR checks are set up, and the App's install link. */
  async app(): Promise<GitHubAppInfo> {
    if (isDemo()) {
      await sleep(120);
      return {
        enabled: true,
        install_url: "https://github.com/apps/vemirix/installations/new",
        fix_enabled: true,
        fix_unavailable_reason: null,
      };
    }
    return request<GitHubAppInfo>("/github/app");
  },
};

// ── Domains ────────────────────────────────────────────────────────────────

/** Demo-mode members and invitations, so invite and remove can be tried. */
const demoMemberState: WorkspaceMember[] = fixtures.demoMembers.map((m) => ({ ...m }));
const demoInviteState: WorkspaceInvite[] = fixtures.demoInvites.map((i) => ({ ...i }));

/** Demo-mode domain records, so the verification flow can be walked through. */
const demoDomainState = new Map<string, VerifiedDomain>(
  fixtures.demoDomains.map((d) => [d.id, { ...d }]),
);

export const domains = {
  async list(workspaceId: string): Promise<VerifiedDomain[]> {
    if (isDemo()) {
      await sleep(240);
      return [...demoDomainState.values()];
    }
    return request<VerifiedDomain[]>(`/workspaces/${workspaceId}/domains`);
  },

  /**
   * `POST /workspaces/{id}/domains` → 201.
   *
   * Idempotent on the backend: asking twice returns the same challenge, so a
   * token the user has already published stays valid.
   */
  async add(workspaceId: string, hostname: string): Promise<VerifiedDomain> {
    if (isDemo()) {
      await sleep(420);
      const host = hostname.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
      const existing = [...demoDomainState.values()].find((d) => d.hostname === host);
      if (existing) return existing;
      const record = fixtures.makeDemoDomain(host);
      demoDomainState.set(record.id, record);
      return record;
    }
    return request<VerifiedDomain>(`/workspaces/${workspaceId}/domains`, {
      method: "POST",
      body: { hostname },
    });
  },

  /** `POST /workspaces/{id}/domains/{domainId}/verify`. Safe to repeat. */
  async verify(workspaceId: string, domainId: string): Promise<VerifiedDomain> {
    if (isDemo()) {
      await sleep(900);
      const record = demoDomainState.get(domainId);
      if (!record) throw new Error("Domain not found");
      const now = new Date();
      const verified: VerifiedDomain = {
        ...record,
        status: "verified",
        verified: true,
        method: "dns_txt",
        covers_subdomains: true,
        verified_at: now.toISOString(),
        expires_at: new Date(now.getTime() + 30 * 24 * 3600_000).toISOString(),
        last_checked_at: now.toISOString(),
        last_error: null,
      };
      demoDomainState.set(domainId, verified);
      return verified;
    }
    return request<VerifiedDomain>(
      `/workspaces/${workspaceId}/domains/${domainId}/verify`,
      { method: "POST" },
    );
  },

  /** `DELETE /workspaces/{id}/domains/{domainId}`. */
  async remove(workspaceId: string, domainId: string): Promise<void> {
    if (isDemo()) {
      await sleep(250);
      demoDomainState.delete(domainId);
      return;
    }
    await request<void>(`/workspaces/${workspaceId}/domains/${domainId}`, {
      method: "DELETE",
    });
  },
};

// ── Repos ──────────────────────────────────────────────────────────────────

export const repos = {
  /** In the workspace's order (pinned, dragged order, name), each with its latest scan. */
  async list(workspaceId: string): Promise<Repo[]> {
    if (isDemo()) {
      await sleep(280);
      return demoRepoList();
    }
    return request<Repo[]>(`/workspaces/${workspaceId}/repos`);
  },

  /** `PUT /workspaces/{id}/repos/{repoId}/schedule`: automatic rescans of the default branch. */
  async setSchedule(workspaceId: string, repoId: string, schedule: ScanSchedule): Promise<Repo> {
    if (isDemo()) {
      await sleep(250);
      const found = demoRepoState.find((r) => r.id === repoId);
      if (!found) throw new Error("Repository not found");
      found.scan_schedule = schedule;
      return { ...found };
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos/${repoId}/schedule`, {
      method: "PUT",
      body: { schedule },
    });
  },

  /**
   * `PUT /workspaces/{id}/repos/{repoId}/pr-checks`: scan every pull request
   * and post a "Vemirix" check on it. Needs write access on GitHub and the
   * GitHub App installed on the repository.
   */
  async setPrChecks(workspaceId: string, repoId: string, mode: PrCheckMode): Promise<Repo> {
    if (isDemo()) {
      await sleep(300);
      const found = demoRepoState.find((r) => r.id === repoId);
      if (!found) throw new Error("Repository not found");
      found.pr_checks = mode;
      return { ...found };
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos/${repoId}/pr-checks`, {
      method: "PUT",
      body: { mode },
    });
  },

  /** `PATCH /workspaces/{id}/repos/{repoId}`: pin, or file under a group. */
  async update(workspaceId: string, repoId: string, patch: RepoLayoutPatch): Promise<Repo> {
    if (isDemo()) {
      await sleep(150);
      applyDemoLayout([repoId], patch);
      return demoRepoState.find((r) => r.id === repoId)!;
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos/${repoId}`, {
      method: "PATCH",
      body: { ...patch },
    });
  },

  /** `PATCH /workspaces/{id}/repos`: the same for many (rename a group, move a selection). */
  async updateMany(
    workspaceId: string,
    repoIds: string[],
    patch: RepoLayoutPatch,
  ): Promise<Repo[]> {
    if (isDemo()) {
      await sleep(200);
      applyDemoLayout(repoIds, patch);
      return demoRepoList();
    }
    return request<Repo[]>(`/workspaces/${workspaceId}/repos`, {
      method: "PATCH",
      body: { repo_ids: repoIds, ...patch },
    });
  },

  /** `PUT /workspaces/{id}/repos/order`: save a drag-and-drop order. */
  async reorder(workspaceId: string, repoIds: string[]): Promise<Repo[]> {
    if (isDemo()) {
      await sleep(150);
      const index = new Map(repoIds.map((id, i) => [id, i]));
      for (const r of demoRepoState) r.position = index.get(r.id) ?? null;
      return demoRepoList();
    }
    return request<Repo[]>(`/workspaces/${workspaceId}/repos/order`, {
      method: "PUT",
      body: { repo_ids: repoIds },
    });
  },

  /** `GET /workspaces/{id}/repos/{repoId}/branches` — live from GitHub, default first. */
  async branches(workspaceId: string, repoId: string): Promise<Branch[]> {
    if (isDemo()) {
      await sleep(260);
      return fixtures.demoBranches;
    }
    return request<Branch[]>(`/workspaces/${workspaceId}/repos/${repoId}/branches`);
  },

  /**
   * `PUT /workspaces/{id}/repos/{repoId}/deployment`.
   *
   * Refused by the API unless the hostname is already verified, so the UI
   * offers verified domains rather than a free-text box that errors.
   */
  async setDeployment(
    workspaceId: string,
    repoId: string,
    deployedUrl: string | null,
  ): Promise<Repo> {
    if (isDemo()) {
      await sleep(400);
      const found = demoRepoState.find((r) => r.id === repoId);
      if (!found) throw new Error("Repository not found");
      found.deployed_url = deployedUrl ? `https://${deployedUrl.replace(/^https?:\/\//, "")}` : null;
      return found;
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos/${repoId}/deployment`, {
      method: "PUT",
      body: { deployed_url: deployedUrl },
    });
  },

  async get(workspaceId: string, repoId: string): Promise<Repo> {
    if (isDemo()) {
      await sleep(180);
      const found = demoRepoState.find((r) => r.id === repoId);
      if (!found) throw new Error("Repository not found");
      return { ...found };
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos/${repoId}`);
  },

  /**
   * `POST /workspaces/{id}/repos` → 201.
   *
   * The request body uses `private`; the response uses `is_private`. Both the
   * owner login and the clone URL come straight from the GitHub payload.
   */
  async attach(workspaceId: string, gh: GithubRepo): Promise<Repo> {
    if (isDemo()) {
      await sleep(600);
      return {
        id: `repo_${gh.id}`,
        workspace_id: workspaceId,
        github_repo_id: gh.id,
        full_name: gh.full_name,
        owner: githubRepoOwner(gh),
        name: gh.name,
        is_private: gh.private,
        default_branch: gh.default_branch,
        description: gh.description,
        deployed_url: null,
        pinned: false,
        position: null,
        group: null,
        latest_scan: null,
        scanning: false,
        trend: [],
        scan_schedule: "off",
        pr_checks: "off",
      };
    }
    return request<Repo>(`/workspaces/${workspaceId}/repos`, {
      method: "POST",
      body: {
        github_repo_id: gh.id,
        owner: githubRepoOwner(gh),
        name: gh.name,
        full_name: gh.full_name,
        private: gh.private,
        default_branch: gh.default_branch,
        description: gh.description,
        clone_url: gh.clone_url,
      },
    });
  },

  /** `GET /workspaces/{id}/repos/{repoId}/dismissals`, newest first. */
  async dismissals(workspaceId: string, repoId: string): Promise<Dismissal[]> {
    if (isDemo()) {
      await sleep(200);
      return repoId === "repo_billing" ? [...demoDismissals] : [];
    }
    return request<Dismissal[]>(`/workspaces/${workspaceId}/repos/${repoId}/dismissals`);
  },

  /** Stop applying a dismissal to future scans. Past scans are unchanged. */
  async removeDismissal(workspaceId: string, repoId: string, id: string): Promise<void> {
    if (isDemo()) {
      await sleep(250);
      const i = demoDismissals.findIndex((d) => d.id === id);
      if (i >= 0) demoDismissals.splice(i, 1);
      return;
    }
    await request<void>(`/workspaces/${workspaceId}/repos/${repoId}/dismissals/${id}`, {
      method: "DELETE",
    });
  },

  /** `DELETE /workspaces/{id}/repos/{repo_id}` → 204. */
  async detach(workspaceId: string, repoId: string): Promise<void> {
    if (isDemo()) {
      await sleep(300);
      return;
    }
    return request<void>(`/workspaces/${workspaceId}/repos/${repoId}`, {
      method: "DELETE",
    });
  },

  /**
   * `GET /workspaces/{id}/repos/{repo_id}/scans` → the *reduced* scan shape.
   * No durations and no mode here; fetch `/scans/{id}` for the full record.
   */
  async scans(
    workspaceId: string,
    repoId: string,
  ): Promise<ScanJobSummary[]> {
    if (isDemo()) {
      await sleep(260);
      const live = [...demoScanState.values()]
        .filter((e) => e.job.repo_id === repoId)
        .map((e) => advanceDemoScan(e.job.id))
        .filter((s): s is ScanJob => !!s)
        .map(toSummary);
      return [
        ...live,
        ...fixtures.demoScans
          .filter((s) => s.repo_id === repoId)
          .map(toSummary),
      ];
    }
    return request<ScanJobSummary[]>(
      `/workspaces/${workspaceId}/repos/${repoId}/scans`,
    );
  },
};

// ── Scans ──────────────────────────────────────────────────────────────────

export const scans = {
  /** `GET /scans/modes`: each mode, and whether it can run here. */
  async modes(): Promise<ScanModeInfo[]> {
    if (isDemo()) {
      await sleep(150);
      return fixtures.demoScanModes;
    }
    return request<ScanModeInfo[]>("/scans/modes");
  },

  /** `POST /scans` → 202 with status `queued`. */
  async create(
    repoId: string,
    mode: ScanMode = "standard",
    branch?: string,
    baseRef?: string,
  ): Promise<ScanJob> {
    if (isDemo()) {
      await sleep(450);
      const id = `scan_${Math.random().toString(36).slice(2, 6)}`;
      const job: ScanJob = {
        id,
        repo_id: repoId,
        status: "queued",
        mode,
        risk_score: null,
        score_version: null,
        findings_count: 0,
        critical_count: 0,
        high_count: 0,
        medium_count: 0,
        low_count: 0,
        info_count: 0,
        commit_hash: Math.random().toString(16).slice(2, 9),
        branch: branch ?? "main",
        base_ref: mode === "pr" ? (baseRef ?? "main") : null,
        started_at: null,
        finished_at: null,
        error_message: null,
        created_at: new Date().toISOString(),
      };
      demoScanState.set(id, { createdAt: Date.now(), job });
      return job;
    }
    return request<ScanJob>("/scans", {
      method: "POST",
      body: {
        repo_id: repoId,
        mode,
        ...(branch ? { branch } : {}),
        // base_ref is only meaningful for pr mode; the backend ignores it otherwise.
        ...(mode === "pr" && baseRef ? { base_ref: baseRef } : {}),
      },
    });
  },

  async get(scanId: string): Promise<ScanJob> {
    if (isDemo()) {
      await sleep(200);
      const job = advanceDemoScan(scanId) ?? fixtures.demoScans.find((s) => s.id === scanId);
      if (!job) throw new Error("Scan not found");
      // Only deep mode runs the AI layer, so only deep scans carry its output.
      const ai = job.status === "succeeded" && job.mode === "deep";
      return {
        ...job,
        executive_summary: ai ? fixtures.demoExecutiveSummary : null,
        fix_plan: ai ? fixtures.demoFixPlan : null,
      };
    }
    return request<ScanJob>(`/scans/${scanId}`);
  },

  async cancel(scanId: string): Promise<ScanJob> {
    if (isDemo()) {
      await sleep(300);
      const entry = demoScanState.get(scanId);
      if (!entry) throw new Error("Scan not found");
      entry.job = { ...entry.job, status: "cancelled" };
      return entry.job;
    }
    return request<ScanJob>(`/scans/${scanId}/cancel`, { method: "POST" });
  },

  /**
   * `GET /scans/{id}/architecture`: the map ArchLens built for the scan, or
   * null when the scan has none (404: ArchLens did not run, or an older scan).
   */
  async architecture(scanId: string): Promise<ArchitectureMap | null> {
    if (isDemo()) {
      await sleep(260);
      return {
        scan_id: scanId,
        archlens_version: "1.0.0",
        model: structuredClone(demoArchitecture) as unknown as ArchitectureMap["model"],
      };
    }
    try {
      return await request<ArchitectureMap>(`/scans/${scanId}/architecture`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },

  /**
   * The scan's findings. With `includeSuppressed`, also the ones left out of
   * the score: ruled not exploitable by AI triage, or suppressed by a person.
   */
  /**
   * `GET /scans/{id}/compare[?against=]` — new, fixed and unchanged findings
   * against the previous finished scan of the branch, or a chosen one.
   */
  async compare(scanId: string, against?: string): Promise<ScanComparison> {
    if (isDemo()) {
      await sleep(300);
      const scan = fixtures.demoScans.find((x) => x.id === scanId) ?? demoScanState.get(scanId)?.job;
      if (!scan) throw new Error("Scan not found");
      const older = fixtures.demoScans
        .filter((x) => x.repo_id === scan.repo_id && x.status === "succeeded" && x.created_at < scan.created_at)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      const baseline = against
        ? (fixtures.demoScans.find((x) => x.id === against) ?? null)
        : (older[0] ?? null);
      const open = fixtures.demoFindings.filter((f) => !f.suppressed);
      if (!baseline) {
        return { scan, baseline: null, new: open, fixed: [], unchanged: 0, score_delta: null };
      }
      // Demo data has one finding set for every scan: pretend the two most
      // severe are fresh, and that two old ones were fixed since.
      const fresh = open.slice(0, 2);
      const fixed = open.slice(-2).map((f, i) => ({ ...f, id: `${f.id}_old${i}`, title: `${f.title} (earlier)` }));
      return {
        scan,
        baseline,
        new: fresh,
        fixed,
        unchanged: Math.max(0, open.length - fresh.length),
        score_delta:
          scan.risk_score !== null && baseline.risk_score !== null
            ? scan.risk_score - baseline.risk_score
            : null,
      };
    }
    return request<ScanComparison>(
      `/scans/${scanId}/compare${against ? `?against=${encodeURIComponent(against)}` : ""}`,
    );
  },

  async findings(
    scanId: string,
    opts: { includeSuppressed?: boolean } = {},
  ): Promise<Finding[]> {
    if (isDemo()) {
      await sleep(380);
      return opts.includeSuppressed
        ? demoFindingState.map((f) => ({ ...f }))
        : demoFindingState.filter((f) => !f.suppressed).map((f) => ({ ...f }));
    }
    return request<Finding[]>(
      `/scans/${scanId}/findings${opts.includeSuppressed ? "?include_suppressed=true" : ""}`,
    );
  },

  /**
   * `POST /scans/{id}/findings/{fid}/dismiss`. The finding leaves the score,
   * and later scans of the repository dismiss the same finding too.
   */
  async dismiss(
    scanId: string,
    findingId: string,
    kind: DismissKind,
    reason?: string,
  ): Promise<FindingChange> {
    if (isDemo()) {
      await sleep(350);
      const f = demoFindingState.find((x) => x.id === findingId);
      if (!f) throw new Error("Finding not found");
      const note = reason?.trim();
      f.suppressed = true;
      f.suppressed_reason = `Dismissed as ${DISMISS_LABEL[kind]} by Demo User${note ? `: ${note}` : ""}`;
      demoDismissals.unshift({
        id: `dis_${Date.now()}`,
        category: f.category,
        title: f.title,
        file_path: f.file_path,
        kind,
        reason: note || null,
        created_by: fixtures.demoUser.id,
        created_at: new Date().toISOString(),
      });
      return { finding: { ...f }, scan: demoRescored(scanId) };
    }
    return request<FindingChange>(`/scans/${scanId}/findings/${findingId}/dismiss`, {
      method: "POST",
      body: { kind, ...(reason?.trim() ? { reason: reason.trim() } : {}) },
    });
  },

  /** `DELETE /scans/{id}/findings/{fid}/dismiss`: count it again. */
  async undismiss(scanId: string, findingId: string): Promise<FindingChange> {
    if (isDemo()) {
      await sleep(300);
      const f = demoFindingState.find((x) => x.id === findingId);
      if (!f) throw new Error("Finding not found");
      f.suppressed = false;
      f.suppressed_reason = null;
      const i = demoDismissals.findIndex((d) => d.title === f.title && d.file_path === f.file_path);
      if (i >= 0) demoDismissals.splice(i, 1);
      return { finding: { ...f }, scan: demoRescored(scanId) };
    }
    return request<FindingChange>(`/scans/${scanId}/findings/${findingId}/dismiss`, {
      method: "DELETE",
    });
  },

  /**
   * `PATCH /scans/{id}/findings/{fid}/tracking`: assign the finding or move its
   * status. Kept for the repository, so later scans show the same.
   */
  async track(scanId: string, findingId: string, patch: FindingTrackingPatch): Promise<Finding> {
    if (isDemo()) {
      await sleep(250);
      const f = demoFindingState.find((x) => x.id === findingId);
      if (!f) throw new Error("Finding not found");
      if (patch.status) f.status = patch.status;
      if ("assignee_id" in patch) {
        const m = patch.assignee_id ? demoMemberState.find((x) => x.user_id === patch.assignee_id) : null;
        if (patch.assignee_id && !m) throw new Error("Assign the finding to a member of this workspace.");
        f.assignee = m ? { id: m.user_id, name: m.display_name || m.email || "Member" } : null;
      }
      f.status_reopened = false;
      return { ...f };
    }
    return request<Finding>(`/scans/${scanId}/findings/${findingId}/tracking`, {
      method: "PATCH",
      body: { ...patch },
    });
  },

  /** `POST /scans/{id}/findings/{fid}/fix`: have AI open a pull request that fixes it. */
  async requestFix(scanId: string, findingId: string): Promise<FixAttempt> {
    if (isDemo()) {
      await sleep(400);
      const started = { scanId, findingId, startedAt: Date.now() };
      demoFixState.unshift(started);
      return demoFix(started);
    }
    return request<FixAttempt>(`/scans/${scanId}/findings/${findingId}/fix`, { method: "POST" });
  },

  /** `GET /scans/{id}/fixes`: every fix tried on the scan's findings, newest first. */
  async fixes(scanId: string): Promise<FixAttempt[]> {
    if (isDemo()) {
      await sleep(150);
      return demoFixState.filter((f) => f.scanId === scanId).map(demoFix);
    }
    return request<FixAttempt[]>(`/scans/${scanId}/fixes`);
  },

  /** A blob or static URL for the scan's PDF report. */
  async reportUrl(scanId: string): Promise<string> {
    if (isDemo()) {
      await sleep(700);
      return fixtures.DEMO_REPORT_URL;
    }
    return fetchReportUrl(scanId);
  },
};

// ── Health ─────────────────────────────────────────────────────────────────

export async function health(): Promise<HealthResponse> {
  if (isDemo()) return { status: "ok", version: "0.1.0", app: "Vemirix" };
  const res = await fetch(`${API_V1.replace(/\/api\/v1$/, "")}/health`);
  return (await res.json()) as HealthResponse;
}

export const api = { auth, users, workspaces, webhooks, github, domains, repos, scans, health };
