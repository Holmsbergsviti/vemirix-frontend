/**
 * Demo fixtures.
 *
 * Every value here is invented for demonstration. The findings are modelled on
 * the shapes Vemirix's three scanners actually emit (secrets · dependencies ·
 * SAST) so the UI is exercised against realistic text lengths, missing fields
 * and severity mixes — the cases that break layouts in production.
 */
import type {
  Branch,
  ExecutiveSummary,
  FixPlan,
  AuthResponse,
  Finding,
  FixAttempt,
  GithubRepo,
  Repo,
  ScanJob,
  ScanModeInfo,
  UsageSummary,
  User,
  VerifiedDomain,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from "./types";

const now = Date.now();
const iso = (minutesAgo: number) =>
  new Date(now - minutesAgo * 60_000).toISOString();

export const demoUser: User = {
  id: "usr_demo",
  email: "you@example.com",
  display_name: "Demo User",
  avatar_url: null,
};

export function demoAuthResponse(
  overrides: {
    email?: string;
    display_name?: string | null;
    is_new?: boolean;
  } = {},
): AuthResponse {
  return {
    user: {
      ...demoUser,
      email: overrides.email ?? demoUser.email,
      display_name:
        overrides.display_name !== undefined
          ? overrides.display_name
          : demoUser.display_name,
    },
    tokens: {
      access_token: "demo.access.token",
      refresh_token: "demo.refresh.token",
      token_type: "bearer",
    },
    is_new: overrides.is_new ?? false,
  };
}

export const demoWorkspaces: Workspace[] = [
  { id: "ws_personal", name: "Personal", slug: "personal", type: "personal", role: "owner" },
  { id: "ws_acme", name: "Acme Platform", slug: "acme-platform", type: "org", role: "admin" },
];

export const demoMembers: WorkspaceMember[] = [
  { user_id: "usr_demo", email: "you@example.com", display_name: "Demo User", role: "owner" },
  { user_id: "usr_2", email: "maya@example.com", display_name: "Maya Osei", role: "admin" },
  { user_id: "usr_3", email: "tomas@example.com", display_name: "Tomas Berg", role: "member" },
];

export const demoRepos: Repo[] = [
  {
    id: "repo_billing",
    workspace_id: "ws_personal",
    github_repo_id: 501234,
    full_name: "acme/billing-api",
    owner: "acme",
    name: "billing-api",
    is_private: true,
    default_branch: "main",
    description: "Invoicing, subscriptions and the Stripe integration",
    deployed_url: "https://billing.acme-demo.com",
    pinned: true,
    position: 0,
    group: "Payments",
    latest_scan: null,
    scanning: false,
    trend: [100, 100, 97],
    scan_schedule: "daily",
    pr_checks: "high",
  },
  {
    id: "repo_ingest",
    workspace_id: "ws_personal",
    github_repo_id: 501987,
    full_name: "acme/data-ingest",
    owner: "acme",
    name: "data-ingest",
    is_private: true,
    default_branch: "main",
    description: "Batch and streaming ingestion pipelines",
    deployed_url: null,
    pinned: false,
    position: 1,
    group: "Platform",
    latest_scan: null,
    scanning: false,
    trend: [64, 71, 82],
    scan_schedule: "weekly",
    pr_checks: "report",
  },
  {
    id: "repo_docs",
    workspace_id: "ws_personal",
    github_repo_id: 502556,
    full_name: "acme/public-docs",
    owner: "acme",
    name: "public-docs",
    is_private: false,
    default_branch: "main",
    description: "Customer-facing documentation site",
    deployed_url: null,
    pinned: false,
    position: 3,
    group: null,
    latest_scan: null,
    scanning: false,
    trend: [8, 3, 1],
    scan_schedule: "off",
    pr_checks: "off",
  },
  {
    id: "repo_worker",
    workspace_id: "ws_personal",
    github_repo_id: 503001,
    full_name: "acme/async-worker",
    owner: "acme",
    name: "async-worker",
    is_private: true,
    default_branch: "develop",
    description: null,
    deployed_url: null,
    pinned: false,
    position: 2,
    group: "Platform",
    latest_scan: null,
    scanning: false,
    trend: [],
    scan_schedule: "off",
    pr_checks: "off",
  },
];

/**
 * Domains the demo workspace has proved it controls. One verified, one still
 * pending, because the pending state is the one the UI has to explain well.
 */
export const demoDomains: VerifiedDomain[] = [
  {
    id: "dom_billing",
    hostname: "acme-demo.com",
    status: "verified",
    verified: true,
    method: "dns_txt",
    covers_subdomains: true,
    verified_at: iso(60 * 24 * 3),
    expires_at: new Date(now + 27 * 24 * 3600_000).toISOString(),
    last_checked_at: iso(60 * 2),
    last_error: null,
    expires_in_days: 30,
    instructions: {
      dns_record_name: "_vemirix-challenge.acme-demo.com",
      dns_record_type: "TXT",
      dns_record_value: "vemirix-verification=8Kq2ZmT7wR2bXvN8sL5cH1dG",
      meta_tag: '<meta name="vemirix-site-verification" content="8Kq2ZmT7wR2bXvN8sL5cH1dG">',
      meta_url: "https://acme-demo.com/",
      http_url: "https://acme-demo.com/.well-known/vemirix-challenge.txt",
      http_file_contents: "vemirix-verification=8Kq2ZmT7wR2bXvN8sL5cH1dG",
    },
  },
  {
    id: "dom_docs",
    hostname: "acme-docs.io",
    status: "failed",
    verified: false,
    method: null,
    covers_subdomains: false,
    verified_at: null,
    expires_at: null,
    last_checked_at: iso(60),
    last_error:
      'DNS: _vemirix-challenge.acme-docs.io has TXT records, but none is this domain\'s token: ' +
      '"vemirix-verification=old7Hn2". Website: No verification file or meta tag on acme-docs.io.',
    expires_in_days: 30,
    instructions: {
      dns_record_name: "_vemirix-challenge.acme-docs.io",
      dns_record_type: "TXT",
      dns_record_value: "vemirix-verification=3Pn9WqR4tY7uI2oL5aS8dF",
      meta_tag: '<meta name="vemirix-site-verification" content="3Pn9WqR4tY7uI2oL5aS8dF">',
      meta_url: "https://acme-docs.io/",
      http_url: "https://acme-docs.io/.well-known/vemirix-challenge.txt",
      http_file_contents: "vemirix-verification=3Pn9WqR4tY7uI2oL5aS8dF",
    },
  },
];

/** A fresh, unverified challenge, for the add-a-domain flow in demo mode. */
export function makeDemoDomain(hostname: string): VerifiedDomain {
  const token = `vemirix-verification=${Math.random().toString(36).slice(2, 12)}`;
  return {
    id: `dom_${Math.random().toString(36).slice(2, 8)}`,
    hostname,
    status: "pending",
    verified: false,
    method: null,
    covers_subdomains: false,
    verified_at: null,
    expires_at: null,
    last_checked_at: null,
    last_error: null,
    expires_in_days: 30,
    instructions: {
      dns_record_name: `_vemirix-challenge.${hostname}`,
      dns_record_type: "TXT",
      dns_record_value: token,
      meta_tag: `<meta name="vemirix-site-verification" content="${token.split("=")[1]}">`,
      meta_url: `https://${hostname}/`,
      http_url: `https://${hostname}/.well-known/vemirix-challenge.txt`,
      http_file_contents: token,
    },
  };
}

export const demoInvites: WorkspaceInvite[] = [
  {
    id: "inv_1",
    email: "lina@example.com",
    role: "member",
    created_at: iso(60 * 5),
    expires_at: new Date(now + 6 * 24 * 3600_000).toISOString(),
    url: null,
  },
];

export const demoBranches: Branch[] = [
  { name: "main", protected: true, is_default: true },
  { name: "develop", protected: false, is_default: false },
  { name: "feature/sso-login", protected: false, is_default: false },
  { name: "release/2.4", protected: true, is_default: false },
];

export const demoGithubRepos: GithubRepo[] = [
  {
    id: 503774,
    name: "notification-svc",
    full_name: "acme/notification-svc",
    private: true,
    default_branch: "main",
    description: "Email and push fan-out service",
    clone_url: "https://github.com/acme/notification-svc.git",
    updated_at: iso(60 * 5),
  },
  {
    id: 503991,
    name: "ml-features",
    full_name: "acme/ml-features",
    private: true,
    default_branch: "main",
    description: "Feature engineering pipelines",
    clone_url: "https://github.com/acme/ml-features.git",
    updated_at: iso(60 * 30),
  },
  {
    id: 504112,
    name: "infra-scripts",
    full_name: "acme/infra-scripts",
    private: false,
    default_branch: "main",
    description: "Deployment and maintenance helpers",
    clone_url: "https://github.com/acme/infra-scripts.git",
    updated_at: iso(60 * 72),
  },
];

/** Mirrors `app/core/modes.py`, with an AI provider configured. */
export const demoScanModes: ScanModeInfo[] = [
  {
    mode: "quick",
    label: "Quick",
    description: "Secrets and vulnerable dependencies in the current code. Seconds.",
    available: true,
    reason: null,
  },
  {
    mode: "standard",
    label: "Standard",
    description:
      "Every scanner: secrets, dependencies, static analysis, git history and the deployed site. No AI.",
    available: true,
    reason: null,
  },
  {
    mode: "deep",
    label: "Deep",
    description:
      "Standard plus the AI agent: it checks which findings are exploitable, explains them and writes a fix plan. Slower, uses AI tokens.",
    available: true,
    reason: null,
  },
  {
    mode: "live",
    label: "Live",
    description:
      "Standard, plus active checks against the running site: it sends the site real requests to probe it. Only a domain you have verified, and only when live scans are turned on.",
    available: false,
    reason: "Live scans are turned off on this server.",
  },
];

export const demoScans: ScanJob[] = [
  {
    id: "scan_9f2a",
    repo_id: "repo_billing",
    status: "succeeded",
    mode: "deep",
    risk_score: 97,
    score_version: 2,
    findings_count: 14,
    critical_count: 1,
    high_count: 4,
    medium_count: 5,
    low_count: 3,
    info_count: 1,
    commit_hash: "8c41f0a",
    branch: "main",
    base_ref: null,
    started_at: iso(41),
    finished_at: iso(38),
    error_message: null,
    created_at: iso(41),
  },
  {
    id: "scan_7b13",
    repo_id: "repo_billing",
    status: "succeeded",
    mode: "standard",
    risk_score: 100,
    score_version: 2,
    findings_count: 14,
    critical_count: 3,
    high_count: 4,
    medium_count: 4,
    low_count: 2,
    info_count: 1,
    commit_hash: "b2d9e77",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 7),
    finished_at: iso(60 * 24 * 7 - 4),
    error_message: null,
    created_at: iso(60 * 24 * 7),
  },
  {
    id: "scan_5d80",
    repo_id: "repo_billing",
    status: "succeeded",
    mode: "standard",
    risk_score: 100,
    score_version: 2,
    findings_count: 17,
    critical_count: 4,
    high_count: 5,
    medium_count: 5,
    low_count: 2,
    info_count: 1,
    commit_hash: "1a0cc31",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 21),
    finished_at: iso(60 * 24 * 21 - 5),
    error_message: null,
    created_at: iso(60 * 24 * 21),
  },
  {
    id: "scan_2e55",
    repo_id: "repo_ingest",
    status: "succeeded",
    mode: "standard",
    risk_score: 82,
    score_version: 2,
    findings_count: 8,
    critical_count: 0,
    high_count: 3,
    medium_count: 3,
    low_count: 1,
    info_count: 1,
    commit_hash: "44b7c19",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 26),
    finished_at: iso(60 * 26 - 3),
    error_message: null,
    created_at: iso(60 * 26),
  },
  {
    id: "scan_3aa1",
    repo_id: "repo_ingest",
    status: "failed",
    mode: "standard",
    risk_score: null,
    score_version: null,
    findings_count: 0,
    critical_count: 0,
    high_count: 0,
    medium_count: 0,
    low_count: 0,
    info_count: 0,
    commit_hash: "e11b204",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 50),
    finished_at: iso(60 * 50 - 1),
    error_message:
      "Clone failed: repository access was revoked for the workspace's GitHub token.",
    created_at: iso(60 * 50),
  },
  {
    id: "scan_1c04",
    repo_id: "repo_docs",
    status: "succeeded",
    mode: "standard",
    risk_score: 1,
    score_version: 2,
    findings_count: 2,
    critical_count: 0,
    high_count: 0,
    medium_count: 0,
    low_count: 1,
    info_count: 1,
    commit_hash: "9de2f04",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 4),
    finished_at: iso(60 * 24 * 4 - 1),
    error_message: null,
    created_at: iso(60 * 24 * 4),
  },
  // Older scans, so the overview's risk trend has a history to draw.
  {
    id: "scan_0b71",
    repo_id: "repo_ingest",
    status: "succeeded",
    mode: "standard",
    risk_score: 96,
    score_version: 2,
    findings_count: 14,
    critical_count: 0,
    high_count: 6,
    medium_count: 5,
    low_count: 2,
    info_count: 1,
    commit_hash: "7f30a92",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 12),
    finished_at: iso(60 * 24 * 12 - 4),
    error_message: null,
    created_at: iso(60 * 24 * 12),
  },
  {
    id: "scan_0a3c",
    repo_id: "repo_ingest",
    status: "succeeded",
    mode: "standard",
    risk_score: 99,
    score_version: 2,
    findings_count: 17,
    critical_count: 1,
    high_count: 7,
    medium_count: 6,
    low_count: 2,
    info_count: 1,
    commit_hash: "c09e5d1",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 35),
    finished_at: iso(60 * 24 * 35 - 4),
    error_message: null,
    created_at: iso(60 * 24 * 35),
  },
  {
    id: "scan_04e9",
    repo_id: "repo_billing",
    status: "succeeded",
    mode: "standard",
    risk_score: 100,
    score_version: 2,
    findings_count: 23,
    critical_count: 5,
    high_count: 7,
    medium_count: 7,
    low_count: 3,
    info_count: 1,
    commit_hash: "5e6b2c8",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 48),
    finished_at: iso(60 * 24 * 48 - 4),
    error_message: null,
    created_at: iso(60 * 24 * 48),
  },
  {
    id: "scan_0192",
    repo_id: "repo_docs",
    status: "succeeded",
    mode: "standard",
    risk_score: 12,
    score_version: 2,
    findings_count: 4,
    critical_count: 0,
    high_count: 0,
    medium_count: 2,
    low_count: 1,
    info_count: 1,
    commit_hash: "a4471bd",
    branch: "main",
    base_ref: null,
    started_at: iso(60 * 24 * 60),
    finished_at: iso(60 * 24 * 60 - 4),
    error_message: null,
    created_at: iso(60 * 24 * 60),
  },
];

/** Findings for `scan_9f2a` — the scan the demo opens by default. */
/** What a finished "Fix with AI" looks like, for the SQL finding (f_03). */
export const demoFixResult = {
  finding_id: "f_03",
  status: "succeeded",
  verification: "verified",
  branch: "vemirix/fix-sql-query-a1b2c3d4",
  pr_number: 128,
  // The demo repository is not real, so there is no pull request to open.
  pr_url: null,
  summary:
    "The customer id is now sent as a bound parameter, so the database never reads it as SQL. The query returns the same rows for a normal id.",
  diff: `--- a/app/services/invoice_service.py
+++ b/app/services/invoice_service.py
@@ -130,5 +130,5 @@
 async def invoices_for_customer(session, customer_id: str):
-    query = f"SELECT * FROM invoices WHERE customer_id = '{customer_id}'"
-    result = await session.execute(text(query))
+    query = text("SELECT * FROM invoices WHERE customer_id = :customer_id")
+    result = await session.execute(query, {"customer_id": customer_id})
     return result.mappings().all()
`,
} satisfies Partial<FixAttempt>;

export const demoFindings: Finding[] = [
  {
    id: "f_01",
    category: "secrets",
    severity: "critical",
    confidence: 0.95,
    title: "Stripe live secret key committed to source",
    description:
      "A Stripe live-mode secret key is hardcoded in the payments client module. Anyone with read access to this repository — including any CI job, contractor, or future fork — can issue charges, refunds and payouts against the production account.",
    file_path: "app/payments/stripe_client.py",
    line_start: 14,
    line_end: 14,
    evidence: 'STRIPE_SECRET_KEY = "sk_live_51H····································"',
    remediation:
      "Revoke the key in the Stripe dashboard immediately — rotation is required even after removal, because the value is preserved in git history. Load it from the environment instead, and add a pre-commit secret scanner to block a recurrence.",
    cve_id: null,
    cvss_score: null,
    ai_explanation:
      "This is the highest-impact finding in the repository. The key is live-mode, not test-mode, and grants full API authority over the merchant account. Because it was committed rather than merely present in the working tree, removing the line does not remediate it — the value remains reachable through `git log -p` for every clone that already exists.",
    ai_fix_step:
      "1. Revoke and roll the key in Stripe.\n2. Replace the literal with `os.environ[\"STRIPE_SECRET_KEY\"]`.\n3. Set the new value in your deployment secret store.\n4. Treat every existing clone as compromised for that key.",
    fingerprint: "a1b2c3d4e5f60001",
  },
  {
    id: "f_02",
    category: "dependencies",
    severity: "high",
    confidence: 0.95,
    title: "cryptography 41.0.1 — vulnerable to NULL dereference in PKCS7",
    description:
      "The pinned version of `cryptography` is affected by a known advisory allowing a crafted PKCS#7 blob to crash the interpreter, giving a remote attacker an availability primitive against any endpoint that parses user-supplied certificates.",
    file_path: "requirements.txt",
    line_start: 7,
    line_end: 7,
    evidence: "cryptography==41.0.1",
    remediation: "Upgrade to cryptography >= 42.0.4.",
    cve_id: "CVE-2024-0000",
    cvss_score: 7.5,
    ai_explanation:
      "Reachability matters here: the certificate-parsing path is exposed through the mTLS handshake in `app/api/deps.py`, so this is not a dormant transitive dependency — untrusted input reaches the affected code.",
    ai_fix_step:
      "Bump the pin to `cryptography>=42.0.4`, re-lock, and run the TLS integration tests.",
    fingerprint: "a1b2c3d4e5f60002",
  },
  {
    id: "f_03",
    category: "sast",
    severity: "high",
    confidence: 0.75,
    title: "SQL query built by string concatenation",
    description:
      "A query in the invoice lookup path is assembled with an f-string that interpolates a request parameter directly into SQL, bypassing the driver's parameter binding.",
    file_path: "app/services/invoice_service.py",
    line_start: 132,
    line_end: 136,
    evidence:
      'query = f"SELECT * FROM invoices WHERE customer_id = \'{customer_id}\'"',
    remediation:
      "Use bound parameters: `session.execute(text(\"... WHERE customer_id = :cid\"), {\"cid\": customer_id})`.",
    cve_id: null,
    cvss_score: null,
    ai_explanation:
      "`customer_id` arrives from a path parameter typed as `str`, so it is not constrained to digits before reaching the query. A value of `' OR '1'='1` returns every invoice in the table — a cross-tenant read, not merely an injection in the abstract.",
    ai_fix_step:
      "Switch to a bound parameter, and tighten the route signature to `customer_id: UUID` so malformed values are rejected at the edge.",
    fingerprint: "a1b2c3d4e5f60003",
    agent_verdict: "exploitable",
    agent_rationale:
      "`customer_id` comes from the route's path parameter (`app/api/invoices.py:41`) and reaches the f-string unchanged; nothing in between casts or validates it.",
  },
  {
    id: "f_04",
    category: "sast",
    severity: "high",
    confidence: 0.75,
    title: "Subprocess invoked with shell=True on partially untrusted input",
    description:
      "An export helper shells out to build a PDF, passing a filename derived from a user-supplied report title.",
    file_path: "app/services/export_service.py",
    line_start: 58,
    line_end: 58,
    evidence: 'subprocess.run(f"wkhtmltopdf {src} {dest}", shell=True)',
    remediation:
      "Pass an argument list and drop `shell=True`: `subprocess.run([\"wkhtmltopdf\", src, dest])`.",
    cve_id: null,
    cvss_score: null,
    ai_explanation:
      "The title is slugified before use, which removes most metacharacters — so this is not trivially exploitable — but the slugifier permits `.` and `-`, and argument injection into wkhtmltopdf (`--read-args-from-stdin`) remains reachable. Worth fixing; not an emergency.",
    ai_fix_step:
      "Replace the shell string with an argv list. No behaviour change is expected.",
    fingerprint: "a1b2c3d4e5f60004",
    agent_verdict: "needs_review",
    agent_rationale:
      "The filename is slugified first, which strips shell metacharacters, but `-` survives and could start an option. Whether wkhtmltopdf accepts one there depends on the installed version.",
  },
  {
    id: "f_05",
    category: "sast",
    severity: "high",
    confidence: 0.95,
    title: "JWT decoded without signature verification",
    description:
      "A debug helper decodes the access token with `verify_signature: False` and is reachable from a non-debug code path.",
    file_path: "app/core/security.py",
    line_start: 204,
    line_end: 209,
    evidence: 'jwt.decode(token, options={"verify_signature": False})',
    remediation:
      "Verify with the signing key on every path; if claims are only needed for logging, log the raw token id instead.",
    cve_id: null,
    cvss_score: null,
    ai_explanation:
      "Any caller can forge claims that this path trusts. The impact depends on what the caller does with the decoded subject — here it selects the tenant for a metrics write, so the worst case is metric poisoning rather than authentication bypass.",
    ai_fix_step:
      "Delete the unverified decode and reuse `decode_access_token`, which already verifies.",
    fingerprint: "a1b2c3d4e5f60005",
    agent_verdict: "exploitable",
    agent_reported: true,
    agent_rationale:
      "The token comes from the request's Authorization header and its `sub` claim selects the tenant two lines later, with verification switched off.",
  },
  {
    id: "f_06",
    category: "dependencies",
    severity: "medium",
    confidence: 0.95,
    title: "requests 2.28.1 — proxy credentials leaked on redirect",
    description:
      "`requests` below 2.31.0 forwards the Proxy-Authorization header across redirects to a different host.",
    file_path: "requirements.txt",
    line_start: 12,
    line_end: 12,
    evidence: "requests==2.28.1",
    remediation: "Upgrade to requests >= 2.31.0.",
    cve_id: "CVE-2023-32681",
    cvss_score: 6.1,
    ai_explanation:
      "No proxy is configured in this service's deployment manifests, so the leak path is not currently live. Fix it on the next dependency sweep rather than as a hotfix.",
    ai_fix_step: "Bump to `requests>=2.31.0`.",
    fingerprint: "a1b2c3d4e5f60006",
  },
  {
    id: "f_07",
    category: "configuration",
    severity: "medium",
    confidence: 0.75,
    title: "CORS allows all origins with credentials enabled",
    description:
      "The FastAPI CORS middleware is configured with `allow_origins=[\"*\"]` while `allow_credentials=True`.",
    file_path: "app/main.py",
    line_start: 47,
    line_end: 52,
    evidence: 'allow_origins=["*"], allow_credentials=True',
    remediation:
      "Enumerate the exact frontend origins; a wildcard with credentials is rejected by browsers and signals a misconfiguration.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60007",
  },
  {
    id: "f_08",
    category: "secrets",
    severity: "medium",
    confidence: 0.55,
    title: "High-entropy string in test fixture",
    description:
      "A 44-character base64-like literal was flagged by entropy analysis in a test fixture file.",
    file_path: "tests/fixtures/tokens.py",
    line_start: 9,
    line_end: 9,
    evidence: "FAKE_TOKEN = \"dGVzdC10b2tlbi····························\"",
    remediation:
      "If this is a real credential, rotate it. If it is a fixture, add it to the scanner's allowlist so it stops surfacing.",
    cve_id: null,
    cvss_score: null,
    ai_explanation:
      "The surrounding module is `tests/fixtures` and the identifier is literally `FAKE_TOKEN`; the value does not match any known provider prefix. Most likely a false positive — a good candidate for suppression with a reason recorded.",
    ai_fix_step: "Suppress with reason \"test fixture, not a live credential\".",
    fingerprint: "a1b2c3d4e5f60008",
  },
  {
    id: "f_09",
    category: "sast",
    severity: "low",
    confidence: 0.75,
    title: "Assert used for a runtime authorisation check",
    description:
      "An `assert` statement guards a permission check. Assertions are stripped when Python runs with `-O`, which would remove the check entirely.",
    file_path: "app/api/deps.py",
    line_start: 88,
    line_end: 88,
    evidence: "assert user.role in (\"owner\", \"admin\")",
    remediation: "Raise `HTTPException(403)` explicitly instead of asserting.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60009",
  },
  {
    id: "f_10",
    category: "configuration",
    severity: "low",
    confidence: 0.75,
    title: "Debug mode enabled in the container image",
    description:
      "`APP_ENV` defaults to `development` in the Dockerfile, which leaves interactive API docs exposed.",
    file_path: "Dockerfile",
    line_start: 22,
    line_end: 22,
    evidence: "ENV APP_ENV=development",
    remediation: "Default to `production` in the image; override locally.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60010",
  },
  {
    id: "f_11",
    category: "other",
    severity: "info",
    confidence: 0.95,
    title: "No dependency lockfile present",
    description:
      "The project pins versions in `requirements.txt` but ships no hash-pinned lockfile, so transitive dependencies can drift between builds.",
    file_path: "requirements.txt",
    line_start: null,
    line_end: null,
    evidence: null,
    remediation: "Generate a lockfile with `pip-compile --generate-hashes`.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60011",
  },
  {
    id: "f_12",
    category: "sast",
    severity: "low",
    confidence: 0.95,
    title: "Standard pseudo-random generators are not suitable for security (B311)",
    description: "`random.choice` used where Bandit cannot tell whether the result is a secret.",
    file_path: "app/services/avatar_service.py",
    line_start: 18,
    line_end: 18,
    evidence: "return random.choice(PALETTE)",
    remediation: "Use the `secrets` module for anything that must be unguessable.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60012",
    agent_verdict: "not_exploitable",
    agent_rationale:
      "Picks a placeholder avatar colour from a fixed palette. Nothing about it needs to be unguessable.",
    suppressed: true,
    suppressed_reason:
      "AI triage: Picks a placeholder avatar colour from a fixed palette. Nothing about it needs to be unguessable.",
  },
  {
    id: "f_13",
    category: "logic",
    severity: "medium",
    confidence: 0.75,
    title: "Check-then-write race on a balance",
    description: "accounts.balance is read (line 14), checked with \u201crow.balance < amount\u201d, and then overwritten with a value computed from that read. Two requests at the same time both read the same old value and both pass the check: the second write wipes out the first (money or stock is created or lost). Do it in one statement: UPDATE accounts SET balance = balance - ? WHERE \u2026 AND balance >= ?, then check the affected row count (or SELECT \u2026 FOR UPDATE). in InvoiceService.apply_credit().\n\nThe code reads a value (e.g. a balance), checks it, and then writes back a value computed from what it read. Two requests running at the same time both read the same old value, both pass the check, and the second write overwrites the first. Money or stock is created out of nothing. A transaction around the write alone does not help when the read happened outside it or without a row lock.\n\nCWE-362: Race Condition / CWE-367: TOCTOU",
    file_path: "app/services/invoice_service.py",
    line_start: 17,
    line_end: 17,
    evidence: "14:         row = self.db.execute(text(\"SELECT balance FROM accounts WHERE id = :id\"), {\"id\": customer_id}).fetchone()\n15:         if row.balance < amount:\n16:             raise ValueError(\"not enough credit\")\n17:         self.db.execute(text(\"UPDATE accounts SET balance = :b WHERE id = :id\"), {\"b\": row.balance - amount, \"id\": customer_id})\n18: \n19:     def pay(self, invoice_id):\n20:         inv = self.db.execute(text(\"SELECT * FROM invoices WHERE id = :id\"), {\"id\": invoice_id}).fetchone()",
    remediation: "Do the check and the change in one atomic statement: UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?, then check the affected row count. Or lock the row when reading (SELECT ... FOR UPDATE, select_for_update(), @Lock(PESSIMISTIC_WRITE)) inside the same transaction, or use optimistic locking with a version column.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60013",
    arch_node_id: "billing-api:InvoiceService",
  },
  {
    id: "f_14",
    category: "logic",
    severity: "medium",
    confidence: 0.75,
    title: "Money truncated instead of rounded",
    description: "int(inv.total * 100) cuts the fraction off. Floating point stores 19.99 as 19.98999\u2026, so it becomes 1998 cents: amounts lose a cent. Round instead: round(x * 100) or Decimal(x).quantize(\u2026). in InvoiceService.pay().\n\nConverting a decimal amount to cents with int(x * 100), Math.floor or a cast cuts the fraction off. Binary floating point stores 19.99 as 19.98999..., so it becomes 1998 cents. Customers are charged or credited a cent less on many amounts, and totals drift.\n\nCWE-682: Incorrect Calculation",
    file_path: "app/services/invoice_service.py",
    line_start: 21,
    line_end: 21,
    evidence: "18: \n19:     def pay(self, invoice_id):\n20:         inv = self.db.execute(text(\"SELECT * FROM invoices WHERE id = :id\"), {\"id\": invoice_id}).fetchone()\n21:         cents = int(inv.total * 100)\n22:         return self.stripe.charge(inv.customer_id, cents)\n23:",
    remediation: "Round instead of truncating: round(x * 100) in Python, Math.round(x * 100) in JavaScript or Java, Math.Round in C#. Better: keep money in a decimal type (Decimal, BigDecimal, decimal) from the moment it is parsed.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60014",
    arch_node_id: "billing-api:InvoiceService",
  },
  {
    id: "f_15",
    category: "logic",
    severity: "low",
    confidence: 0.75,
    title: "Exception swallowed",
    description: "catch (Exception) is empty: the error disappears and the code carries on as if it worked. in AvatarService.fetch().\n\nThe error disappears and the code carries on as if the operation worked. The caller cannot react, and the data may be left half-done.\n\nCWE-390: Detection of Error Condition Without Action",
    file_path: "app/services/avatar_service.py",
    line_start: 8,
    line_end: 8,
    evidence: "5:     def fetch(self, url):\n6:         try:\n7:             return requests.get(url, timeout=5).content\n8:         except Exception:\n9:             pass\n10:",
    remediation: "Handle the error, rethrow it (wrapped if needed), or return a result that tells the caller it failed. Catch the narrowest exception type you can.",
    cve_id: null,
    cvss_score: null,
    ai_explanation: null,
    ai_fix_step: null,
    fingerprint: "a1b2c3d4e5f60015",
    arch_node_id: "billing-api:AvatarService",
  },
];

// Where each demo finding sits on the demo architecture map (demo-architecture.json).
// The test fixture (f_08) is in no service's code, so it has no place on the map.
const DEMO_PINS: Record<string, string> = {
  f_01: "billing-api:StripeClient",
  f_02: "billing-api",
  f_03: "billing-api:InvoiceService",
  f_04: "billing-api:ExportService",
  f_05: "billing-api",
  f_06: "billing-api",
  f_07: "billing-api:main",
  f_09: "billing-api",
  f_10: "billing-api",
  f_11: "billing-api",
  f_12: "billing-api:AvatarService",
};
for (const f of demoFindings) if (!f.arch_node_id) f.arch_node_id = DEMO_PINS[f.id] ?? null;

// A team at work: one finding being fixed, one assigned, one marked fixed.
Object.assign(demoFindings[1], { status: "in_progress", assignee: { id: "usr_2", name: "Maya Osei" } });
Object.assign(demoFindings[3], { assignee: { id: "usr_demo", name: "Demo User" } });
Object.assign(demoFindings[5], { status: "fixed", assignee: { id: "usr_3", name: "Tomas Berg" } });

export const demoUsage: UsageSummary = {
  workspace_id: "ws_personal",
  by_task: [
    {
      provider: "anthropic",
      task_name: "explain_finding",
      calls: 231,
      prompt_tokens: 288_900,
      completion_tokens: 79_400,
      total_tokens: 368_300,
    },
    {
      provider: "anthropic",
      task_name: "executive_summary",
      calls: 42,
      prompt_tokens: 121_500,
      completion_tokens: 28_700,
      total_tokens: 150_200,
    },
    {
      provider: "openai",
      task_name: "generate_fix_plan",
      calls: 37,
      prompt_tokens: 75_800,
      completion_tokens: 14_840,
      total_tokens: 90_640,
    },
    {
      provider: "openai",
      task_name: "explain_finding",
      calls: 58,
      prompt_tokens: 79_000,
      completion_tokens: 19_980,
      total_tokens: 98_980,
    },
  ],
  total_calls: 368,
  total_tokens: 708_120,
};

/**
 * The PDF for `scan_9f2a`, rendered once by the backend's own report template
 * from these fixtures, so the demo download is the real thing.
 */
export const DEMO_REPORT_URL = "/demo/vemirix-sample-report.pdf";

export const demoExecutiveSummary: ExecutiveSummary = {
  overview:
    "This scan of acme/billing-api surfaced 11 findings, of which two need action today. A live Stripe secret key is committed and still in git history, and a vulnerable cryptography release sits on a reachable code path. Most of the rest is ordinary hardening.",
  top_risks: [
    "Live Stripe secret key committed in app/payments/stripe_client.py, still present in git history.",
    "cryptography release affected by a parsing advisory, reachable from the mTLS handshake.",
    "String-concatenated SQL in the invoice lookup: a crafted customer id returns other tenants' records.",
  ],
  immediate_actions: [
    "Revoke and rotate the Stripe key; deleting the line is not enough.",
    "Upgrade cryptography to the fixed release and redeploy.",
  ],
  positive_notes: [
    "Dependency upgrades merged in week two cleared four findings.",
  ],
};

export const demoFixPlan: FixPlan = {
  summary:
    "Rotate the leaked key first, then close the reachable dependency advisory, then fix the SQL injection. The remaining items can go into the next sprint.",
  steps: [
    {
      order: 1,
      title: "Rotate the Stripe secret key",
      finding_titles: ["Stripe secret key committed to source"],
      action:
        "Revoke the key in the Stripe dashboard, issue a new one, and load it from the environment instead of the source file.",
      verification: "The old key returns 401 from the Stripe API; a fresh scan reports no secret in the checkout.",
      priority: "immediate",
    },
    {
      order: 2,
      title: "Upgrade cryptography",
      finding_titles: ["cryptography: parsing advisory"],
      action: "Bump cryptography to the first fixed release in requirements.txt and redeploy.",
      verification: "The dependency finding is gone from the next scan.",
      priority: "immediate",
    },
    {
      order: 3,
      title: "Parameterise the invoice lookup query",
      finding_titles: ["SQL built by string concatenation"],
      action: "Pass the customer id as a bound parameter instead of formatting it into the SQL string.",
      verification: "A request with a quote in the customer id returns 404, not another tenant's data.",
      priority: "short_term",
    },
  ],
};

