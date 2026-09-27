"use client";

/**
 * Domain ownership, as a settings card.
 *
 * This is the gate in front of every network scan, so the job of this UI is
 * less "collect a hostname" and more "make the proof easy to complete". Most
 * of the surface is therefore the challenge itself: two copyable values, and a
 * Check button that can be pressed repeatedly while DNS propagates.
 *
 * The pending state is the one that matters. A verified domain needs one line;
 * an unverified one needs everything the person has to go and do.
 */
import { useState } from "react";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  ErrorNote,
  Field,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import { useAsync } from "@/lib/use-async";
import type { VerifiedDomain } from "@/lib/api/types";

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked; the value is selectable either way */
    }
  }

  return (
    <div className="space-y-1">
      <p className="text-[11.5px] font-semibold uppercase tracking-wider text-fog-500">
        {label}
      </p>
      <div className="flex items-stretch gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-ink-750 bg-ink-900 px-3 py-2 font-mono text-[12.5px] text-fog-200">
          {value}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          aria-label={`Copy ${label}`}
          className="flex w-[74px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-ink-750 bg-ink-850 text-[12px] text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
        >
          {copied ? (
            <>
              <Icon.Check width={13} height={13} /> Copied
            </>
          ) : (
            <>
              <Icon.Copy width={13} height={13} /> Copy
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function Challenge({ domain }: { domain: VerifiedDomain }) {
  const i = domain.instructions;
  return (
    <div className="space-y-4 rounded-xl border border-ink-800 bg-ink-900/60 p-4">
      <p className="text-[13px] leading-relaxed text-fog-400">
        Prove you control <span className="text-fog-200">{domain.hostname}</span> by
        doing <em>either</em> of these. DNS is the stronger proof; the file is
        quicker if you already deploy the site.
      </p>

      <div className="space-y-3">
        <p className="text-[12.5px] font-semibold text-fog-200">
          Option 1 — add a DNS record
        </p>
        <div className="grid gap-3 sm:grid-cols-[1fr_88px]">
          <CopyRow label="Name" value={i.dns_record_name} />
          <div className="space-y-1">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-fog-500">
              Type
            </p>
            <code className="block rounded-lg border border-ink-750 bg-ink-900 px-3 py-2 font-mono text-[12.5px] text-fog-200">
              {i.dns_record_type}
            </code>
          </div>
        </div>
        <CopyRow label="Value" value={i.dns_record_value} />
      </div>

      <div className="space-y-3 border-t border-ink-850 pt-4">
        <p className="text-[12.5px] font-semibold text-fog-200">
          Option 2 — serve a file
        </p>
        <CopyRow label="At this URL" value={i.http_url} />
        <CopyRow label="Containing exactly" value={i.http_file_contents} />
        <p className="text-[12px] leading-relaxed text-fog-500">
          The file has to contain the token and nothing else. A single-page app
          that answers every URL with its index will not pass.
        </p>
      </div>
    </div>
  );
}

function DomainRow({
  domain,
  workspaceId,
  onChanged,
}: {
  domain: VerifiedDomain;
  workspaceId: string;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(!domain.verified);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setChecking(true);
    setError(null);
    try {
      const updated = await api.domains.verify(workspaceId, domain.id);
      if (!updated.verified) {
        setError(updated.last_error ?? "The check did not pass yet.");
      }
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check could not be run.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] text-fog-100">{domain.hostname}</p>
          <p className="text-[12px] text-fog-500">
            {domain.verified ? (
              <>
                Verified by{" "}
                {domain.method === "dns_txt" ? "DNS record" : "file"} · re-checked
                before every scan, expires after {domain.expires_in_days} days
              </>
            ) : (
              "Not verified — this host will not be scanned"
            )}
          </p>
        </div>

        <Chip tone={domain.verified ? "iris" : "neutral"}>
          {domain.verified ? "Verified" : "Pending"}
        </Chip>

        <Button variant="secondary" size="sm" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide" : "Show"} setup
        </Button>
        <Button size="sm" onClick={() => void check()} disabled={checking}>
          {checking ? "Checking…" : domain.verified ? "Re-check" : "Check now"}
        </Button>
      </div>

      {open && (
        <div className="mt-4 space-y-3">
          <Challenge domain={domain} />
          {(error ?? domain.last_error) && !domain.verified && (
            <ErrorNote>{error ?? domain.last_error}</ErrorNote>
          )}
        </div>
      )}
    </li>
  );
}

export function DomainsCard({ workspaceId }: { workspaceId: string }) {
  const list = useAsync(() => api.domains.list(workspaceId), [workspaceId]);
  const [hostname, setHostname] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    const value = hostname.trim();
    if (!value) return;
    setAdding(true);
    setError(null);
    try {
      await api.domains.add(workspaceId, value);
      setHostname("");
      list.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That hostname could not be added.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Verified domains"
        subtitle="Vemirix will not send traffic to a host you have not proved you control"
      />

      <div className="border-b border-ink-850 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field
              label="Add a domain"
              placeholder="app.example.com"
              value={hostname}
              onChange={(e) => setHostname(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void add();
              }}
              hint="The hostname of a site you run. Not an IP address."
            />
          </div>
          <Button onClick={() => void add()} disabled={adding || !hostname.trim()}>
            <Icon.Plus width={15} height={15} />
            {adding ? "Adding…" : "Add"}
          </Button>
        </div>
        {error && (
          <div className="mt-3">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
      </div>

      {list.loading ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : list.error ? (
        <div className="p-5">
          <ErrorNote>{list.error}</ErrorNote>
        </div>
      ) : (list.data ?? []).length === 0 ? (
        <p className="px-5 py-8 text-center text-[13px] text-fog-500">
          No domains yet. Add one to let a scan also inspect the running site.
        </p>
      ) : (
        <ul className="divide-y divide-ink-850">
          {(list.data ?? []).map((d) => (
            <DomainRow
              key={d.id}
              domain={d}
              workspaceId={workspaceId}
              onChanged={list.reload}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
