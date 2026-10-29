import type { Metadata } from "next";
import { Card, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "API documentation",
  description:
    "The Vemirix REST API: authentication, workspaces, repositories, scans, findings and reports.",
};

interface Endpoint {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  desc: string;
  auth?: boolean;
}

const GROUPS: { name: string; blurb: string; endpoints: Endpoint[] }[] = [
  {
    name: "Auth",
    blurb:
      "Email/password or GitHub OAuth. Both return a JWT pair; the access token expires after 30 minutes and is refreshed with the refresh token.",
    endpoints: [
      { method: "POST", path: "/auth/register", desc: "Create an account and a personal workspace.", auth: false },
      { method: "POST", path: "/auth/login", desc: "Exchange credentials for a token pair.", auth: false },
      { method: "POST", path: "/auth/refresh", desc: "Exchange a refresh token for a new pair.", auth: false },
      { method: "GET", path: "/auth/github/authorize", desc: "Begin the GitHub OAuth handshake.", auth: false },
      { method: "GET", path: "/auth/github/callback", desc: "Complete the handshake; returns a token pair.", auth: false },
      { method: "POST", path: "/auth/logout", desc: "Invalidate the refresh token." },
    ],
  },
  {
    name: "Workspaces",
    blurb:
      "Every account gets a personal workspace on registration. Organization workspaces add members with owner, admin or member roles.",
    endpoints: [
      { method: "GET", path: "/workspaces", desc: "List workspaces you belong to." },
      { method: "GET", path: "/workspaces/{id}", desc: "Fetch one workspace." },
      { method: "GET", path: "/workspaces/{id}/members", desc: "List members and roles." },
      { method: "POST", path: "/workspaces/{id}/members", desc: "Invite a member by email." },
      { method: "PATCH", path: "/workspaces/{id}/members/{user_id}", desc: "Change a member's role. Owner or admin only." },
      { method: "DELETE", path: "/workspaces/{id}/members/{user_id}", desc: "Remove a member (owner or admin), or leave the workspace yourself." },
      { method: "POST", path: "/workspaces/{id}/invites", desc: "Invite by email. Adds an existing account at once; otherwise returns a single-use link valid for 7 days." },
      { method: "GET", path: "/workspaces/{id}/invites", desc: "Pending invitations. Owner or admin only." },
      { method: "DELETE", path: "/workspaces/{id}/invites/{invite_id}", desc: "Revoke an invitation link." },
      { method: "GET", path: "/invites/{token}", desc: "What an invitation link is for." },
      { method: "POST", path: "/invites/{token}/accept", desc: "Join the workspace as the signed-in user." },
      { method: "GET", path: "/workspaces/{id}/usage", desc: "AI token usage and cost. Owner or admin only." },
    ],
  },
  {
    name: "Repositories",
    blurb:
      "List what GitHub exposes, then attach the ones you want scanned. Detaching a repository keeps its scan history.",
    endpoints: [
      { method: "GET", path: "/github/repos", desc: "Repositories visible to your GitHub grant." },
      { method: "GET", path: "/workspaces/{id}/repos", desc: "Repositories attached to a workspace." },
      { method: "POST", path: "/workspaces/{id}/repos", desc: "Attach a GitHub repository." },
      { method: "GET", path: "/workspaces/{id}/repos/{repo_id}", desc: "Fetch one attached repository." },
      { method: "DELETE", path: "/workspaces/{id}/repos/{repo_id}", desc: "Detach. Scan history is preserved." },
      { method: "GET", path: "/workspaces/{id}/repos/{repo_id}/scans", desc: "Scan history for a repository." },
      { method: "GET", path: "/workspaces/{id}/repos/{repo_id}/branches", desc: "Branches that can be scanned, default first. Read live from GitHub." },
    ],
  },
  {
    name: "Domains",
    blurb:
      "A code scan is authorised by GitHub. A hostname is authorised by nobody, so Vemirix will not send traffic to a host you have not proved you control. Prove it with a DNS TXT record (which also covers subdomains), a meta tag in the home page's head, or a file under /.well-known. Verification lasts 30 days and is re-checked before the next scan after that.",
    endpoints: [
      { method: "GET", path: "/workspaces/{id}/domains", desc: "Domains this workspace has verified or started verifying." },
      { method: "POST", path: "/workspaces/{id}/domains", desc: "Issue a challenge. Idempotent — the token does not rotate." },
      { method: "POST", path: "/workspaces/{id}/domains/{domain_id}/verify", desc: "Check now. DNS is asked of the domain's own nameservers, so a new record is found at once. Safe to repeat." },
      { method: "DELETE", path: "/workspaces/{id}/domains/{domain_id}", desc: "Forget a domain." },
      { method: "PUT", path: "/workspaces/{id}/repos/{repo_id}/deployment", desc: "Point a repository at a verified host, so scans cover the running site too." },
    ],
  },
  {
    name: "Scans and findings",
    blurb:
      "Scans are asynchronous. Create one, then poll it: queued → running → succeeded, failed or cancelled.",
    endpoints: [
      { method: "GET", path: "/scans/modes", desc: "The scan modes (quick, standard, deep) and whether each can run on this server and plan." },
      { method: "POST", path: "/scans", desc: "Enqueue a scan of any branch (default branch if none given) in a mode: quick, standard (default) or deep. Returns 202 with status queued." },
      { method: "GET", path: "/scans/{id}", desc: "Poll status, risk score and severity counts." },
      { method: "POST", path: "/scans/{id}/cancel", desc: "Cancel a pending or running scan." },
      { method: "GET", path: "/scans/{id}/findings", desc: "All findings for a succeeded scan." },
      { method: "GET", path: "/scans/{id}/report", desc: "PDF report, rendered on request." },
    ],
  },
];

const METHOD_TONE: Record<Endpoint["method"], string> = {
  GET: "text-[var(--color-sev-low)]",
  POST: "text-[var(--color-sev-pass)]",
  PATCH: "text-[var(--color-sev-medium)]",
  PUT: "text-[var(--color-sev-medium)]",
  DELETE: "text-[var(--color-sev-critical)]",
};

export default function DocsPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-16 sm:py-20">
      <header className="max-w-2xl">
        <Chip tone="iris">API</Chip>
        <h1 className="mt-5 text-[clamp(2rem,4.5vw,2.9rem)] font-semibold leading-tight tracking-[-0.03em] text-fog-100">
          Everything the dashboard does, you can do over HTTP
        </h1>
        <p className="mt-5 text-[16px] leading-relaxed text-fog-300">
          The API came first and remains the product surface. This UI is one
          client of it; your CI is another.
        </p>
      </header>

      <Card className="mt-10 overflow-hidden">
        <div className="border-b border-ink-750 px-5 py-3.5">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-fog-500">
            Base URL
          </p>
          <code className="mt-1 block break-all font-mono text-[13.5px] text-fog-100">
            https://your-api.example.com/api/v1
          </code>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-semibold uppercase tracking-wider text-fog-500">
            Authentication
          </p>
          <code className="mt-1 block break-all font-mono text-[13.5px] text-fog-100">
            Authorization: Bearer &lt;access_token&gt;
          </code>
        </div>
      </Card>

      <div className="mt-12 space-y-12">
        {GROUPS.map((g) => (
          <section key={g.name}>
            <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
              {g.name}
            </h2>
            <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-fog-400">
              {g.blurb}
            </p>

            <div className="mt-5 overflow-hidden rounded-[var(--radius-card)] border border-ink-750">
              <div className="divide-y divide-ink-800">
                {g.endpoints.map((e) => (
                  <div
                    key={e.method + e.path}
                    className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-baseline sm:gap-4"
                  >
                    <div className="flex min-w-0 items-baseline gap-3">
                      <span
                        className={`w-[52px] font-mono text-[11.5px] font-semibold ${METHOD_TONE[e.method]}`}
                      >
                        {e.method}
                      </span>
                      <code className="min-w-0 break-all font-mono text-[13px] text-fog-100">
                        {e.path}
                      </code>
                    </div>
                    <p className="flex-1 text-[13px] leading-relaxed text-fog-400 sm:text-right">
                      {e.desc}
                      {e.auth === false && (
                        <span className="ml-2 text-fog-500">· no auth</span>
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>

      <section className="mt-14 border-t border-ink-850 pt-10">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          A scan, end to end
        </h2>
        <pre className="thin-scroll mt-5 overflow-x-auto rounded-[var(--radius-card)] border border-ink-750 bg-ink-900 p-5 font-mono text-[12.5px] leading-relaxed text-fog-300">
{`# 1 — authenticate
curl -sX POST "$API/auth/login" \\
  -H 'Content-Type: application/json' \\
  -d '{"email":"you@example.com","password":"..."}'

# 2 — find your workspace, attach a repo
curl -s "$API/workspaces" -H "Authorization: Bearer $TOKEN"

curl -sX POST "$API/workspaces/$WS/repos" \\
  -H "Authorization: Bearer $TOKEN" \\
  -H 'Content-Type: application/json' \\
  -d '{"github_repo_id":12345678,"owner":"acme","name":"billing-api",
       "full_name":"acme/billing-api","private":true,"default_branch":"main"}'

# 3 — scan, then poll
SCAN=$(curl -sX POST "$API/scans" -H "Authorization: Bearer $TOKEN" \\
  -H 'Content-Type: application/json' \\
  -d '{"repo_id":"'$REPO'","mode":"standard"}' | jq -r .id)

until [ "$(curl -s "$API/scans/$SCAN" -H "Authorization: Bearer $TOKEN" \\
  | jq -r .status)" = completed ]; do sleep 3; done

# 4 — read the findings
curl -s "$API/scans/$SCAN/findings" -H "Authorization: Bearer $TOKEN" | jq`}
        </pre>
      </section>

      <section className="mt-12 border-t border-ink-850 pt-10">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          Errors
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-fog-400">
          Every error responds with{" "}
          <code className="rounded bg-ink-850 px-1.5 py-0.5 font-mono text-[13px] text-fog-200">
            {`{ "detail": "..." }`}
          </code>
          .
        </p>
        <dl className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {[
            ["400", "Validation error"],
            ["401", "Missing or invalid token"],
            ["403", "Insufficient role"],
            ["404", "Not found"],
            ["409", "Conflict, e.g. duplicate email"],
            ["429", "Rate limit exceeded"],
          ].map(([code, meaning]) => (
            <div key={code} className="flex items-baseline gap-3 border-b border-ink-850 py-2">
              <dt className="w-10 font-mono text-[13px] text-fog-100">{code}</dt>
              <dd className="text-[13.5px] text-fog-400">{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-12 flex items-start gap-2.5 rounded-[var(--radius-card)] border border-ink-750 bg-ink-900 p-4 text-[13.5px] leading-relaxed text-fog-400">
        <Icon.File width={16} height={16} className="mt-0.5 shrink-0 text-iris-400" />
        <span className="min-w-0 break-words">
          Interactive OpenAPI docs are served by the backend at{" "}
          <code className="font-mono text-fog-200">/docs</code> when{" "}
          <code className="font-mono text-fog-200">APP_ENV=development</code>. They
          are disabled in production by design.
        </span>
      </p>
    </div>
  );
}
