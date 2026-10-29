"use client";

/**
 * Consent for an app connecting to Vemirix over MCP (claude.ai and Claude
 * Desktop connectors, Cursor, ...).
 *
 * The app sends the person to the backend's /oauth/authorize, which checks it
 * and redirects here with a signed `request`. Under /app so the sign-in guard
 * applies: signed out, the person logs in and comes back. They pick the
 * workspace and what the connection may do; the backend answers with the URL
 * to send the browser back to the app. Backend: app/services/mcp_oauth_service.py.
 */
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/app/shell";
import { Button, Card, ErrorNote, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { connect, safeRedirect, type ApiKeyScope } from "@/lib/api/agent-keys";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";

const SCOPE_TEXT: Record<ApiKeyScope, { label: string; detail: string }> = {
  read: {
    label: "Read repositories, scans and findings",
    detail: "Always included: without it the app can do nothing.",
  },
  scan: { label: "Start and cancel scans", detail: "Scans count toward your plan like any other." },
  triage: {
    label: "Dismiss and restore findings",
    detail: "The app must give a reason, and each dismissal names it, so you can review and undo it.",
  },
};

const SELECT =
  "h-10 w-full rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25";

function Consent() {
  const params = useSearchParams();
  const request = params.get("request") ?? "";
  const { user, workspaces, workspace } = useSession();
  const preview = useAsync(() => {
    if (!request) {
      return Promise.reject(new Error("This link is missing its connection request. Start again from your app."));
    }
    return connect.preview(request);
  }, [request]);
  const [workspaceId, setWorkspaceId] = useState<string>("");
  const [scopes, setScopes] = useState<Set<ApiKeyScope>>(new Set());
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId && workspace) setWorkspaceId(workspace.id);
  }, [workspace, workspaceId]);

  const p = preview.data;
  useEffect(() => {
    // Triage changes what people see, so it starts off even when asked for.
    if (p) setScopes(new Set(p.scopes.filter((s) => s !== "triage")));
  }, [p]);

  async function decide(approve: boolean) {
    setBusy(approve ? "allow" : "deny");
    setError(null);
    try {
      const granted: ApiKeyScope[] = ["read", ...[...scopes].filter((s) => s !== "read")];
      const url = await connect.decide(
        request,
        approve ? { approve, workspace_id: workspaceId, scopes: granted } : { approve },
      );
      const target = safeRedirect(new URL(url, window.location.href).toString());
      if (!target) throw new Error("The app's return address is not allowed.");
      window.location.assign(target);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not finish connecting.");
      setBusy(null);
    }
  }

  function toggle(scope: ApiKeyScope, on: boolean) {
    setScopes((prev) => {
      const next = new Set(prev);
      if (on) next.add(scope);
      else next.delete(scope);
      return next;
    });
  }

  return (
    <div className="max-w-xl px-5 py-6 sm:px-8">
      <Card>
        <div className="space-y-5 p-6">
          {preview.loading ? (
            <>
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </>
          ) : preview.error ? (
            <ErrorNote>{preview.error}</ErrorNote>
          ) : p ? (
            <>
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-iris-500/10 text-iris-300">
                  <Icon.Sparkles width={19} height={19} />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-fog-100">
                    {p.client_name} wants to use Vemirix
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-fog-400">
                    It will act as you ({user?.email ?? "this account"}) in one workspace. When you
                    decide, you go back to{" "}
                    <span className="font-medium text-fog-200">{p.redirect_host}</span>. Only allow
                    it if you started this from that app.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="connect-workspace" className="block text-[13px] font-medium text-fog-300">
                  Workspace
                </label>
                <select
                  id="connect-workspace"
                  value={workspaceId}
                  onChange={(e) => setWorkspaceId(e.target.value)}
                  className={SELECT}
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="space-y-2.5">
                <legend className="mb-1 text-[13px] font-medium text-fog-300">It may</legend>
                {(["read", "scan", "triage"] as ApiKeyScope[])
                  .filter((s) => s === "read" || p.scopes.includes(s))
                  .map((s) => (
                    <label key={s} className="flex cursor-pointer items-start gap-2.5 text-[13px] text-fog-300">
                      <input
                        type="checkbox"
                        checked={s === "read" || scopes.has(s)}
                        disabled={s === "read"}
                        onChange={(e) => toggle(s, e.target.checked)}
                        className="mt-0.5 size-4 accent-[var(--color-iris-500)]"
                      />
                      <span>
                        {SCOPE_TEXT[s].label}
                        <span className="block text-[12.5px] text-fog-500">{SCOPE_TEXT[s].detail}</span>
                      </span>
                    </label>
                  ))}
              </fieldset>

              <p className="text-[12.5px] leading-relaxed text-fog-500">
                The connection shows up under Agents, where you can disconnect it at any time.
              </p>

              {error && <ErrorNote>{error}</ErrorNote>}
              <div className="flex gap-3">
                <Button loading={busy === "allow"} disabled={!!busy || !workspaceId} onClick={() => void decide(true)}>
                  Allow
                </Button>
                <Button variant="secondary" loading={busy === "deny"} disabled={!!busy} onClick={() => void decide(false)}>
                  Deny
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

export default function ConnectPage() {
  return (
    <>
      <PageHeader title="Connect an app" />
      <Suspense fallback={null}>
        <Consent />
      </Suspense>
    </>
  );
}
