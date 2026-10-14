"use client";

/**
 * Point a repository at the site it runs on.
 *
 * A dropdown of verified domains rather than a text box, because the API
 * refuses anything unverified. Offering a free-text field would mean inviting
 * a value and then rejecting it — the constraint is easier to understand as a
 * short list than as an error message. A domain verified by DNS covers its
 * subdomains, so for those a subdomain can be typed in front of it.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Card, CardHeader, ErrorNote, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import { useAsync } from "@/lib/use-async";
import type { Repo } from "@/lib/api/types";

function hostOf(url: string | null): string {
  return url ? url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "";
}

export function DeploymentCard({
  repo,
  workspaceId,
  onChanged,
}: {
  repo: Repo;
  workspaceId: string;
  onChanged: () => void;
}) {
  const domains = useAsync(() => api.domains.list(workspaceId), [workspaceId]);
  const current = hostOf(repo.deployed_url);
  const [selected, setSelected] = useState(current);
  const [sub, setSub] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verified = (domains.data ?? []).filter((d) => d.verified);
  const chosen = verified.find((d) => d.hostname === selected);

  // Split a saved host like www.example.com into the verified domain that
  // covers it and the subdomain in front, once the domains have loaded.
  useEffect(() => {
    if (!current || !domains.data) return;
    const covering = domains.data
      .filter((d) => d.verified)
      .filter((d) => current === d.hostname || (d.covers_subdomains && current.endsWith(`.${d.hostname}`)))
      .sort((a, b) => b.hostname.length - a.hostname.length)[0];
    if (covering) {
      setSelected(covering.hostname);
      setSub(current === covering.hostname ? "" : current.slice(0, -covering.hostname.length - 1));
    }
  }, [current, domains.data]);

  const target = selected && sub.trim() && chosen?.covers_subdomains
    ? `${sub.trim().replace(/\.+$/, "")}.${selected}`
    : selected;
  const dirty = target !== current;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api.repos.setDeployment(workspaceId, repo.id, target || null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The deployment could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Deployment"
        subtitle="Scan the running site alongside the code"
      />
      <div className="space-y-4 p-5">
        <p className="text-[13px] leading-relaxed text-fog-400">
          When this repository is linked to a site, a scan also reads what that
          site actually returns — security headers, cookie flags, TLS, and
          whether anything is exposed that should not be. The code says the
          cookie is set with <code className="text-fog-200">SameSite</code>; the
          deployment says whether it really is.
        </p>

        {domains.loading ? (
          <Skeleton className="h-10" />
        ) : verified.length === 0 ? (
          <div className="rounded-xl border border-ink-800 bg-ink-900/60 p-4">
            <p className="text-[13px] text-fog-300">
              No verified domains yet.
            </p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-fog-500">
              Vemirix will not send traffic to a host you have not proved you
              control. Verify one in{" "}
              <Link href="/app/settings" className="text-iris-300 hover:underline">
                Settings
              </Link>
              , then come back.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {chosen?.covers_subdomains && (
              <>
                <label htmlFor="deployment-sub" className="sr-only">
                  Subdomain
                </label>
                <input
                  id="deployment-sub"
                  value={sub}
                  onChange={(e) => setSub(e.target.value.toLowerCase())}
                  placeholder="www (optional)"
                  className="h-10 rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 placeholder:text-fog-600 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25 sm:w-40"
                />
              </>
            )}
            <label htmlFor="deployment-host" className="sr-only">
              Deployed at
            </label>
            <select
              id="deployment-host"
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                setSub("");
              }}
              className="h-10 flex-1 rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 transition-colors focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25"
            >
              <option value="">Not deployed / don&apos;t scan a site</option>
              {verified.map((d) => (
                <option key={d.id} value={d.hostname}>
                  {d.covers_subdomains ? `${d.hostname} (and subdomains)` : d.hostname}
                </option>
              ))}
            </select>
            <Button onClick={() => void save()} disabled={saving || !dirty}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        )}

        {repo.deployed_url && (
          <p className="flex items-center gap-1.5 text-[12.5px] text-fog-500">
            <Icon.ShieldCheck width={14} height={14} />
            Scanning {hostOf(repo.deployed_url)} with each scan. Ownership is
            re-checked every time.
          </p>
        )}

        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Card>
  );
}
