"use client";

/**
 * Domain ownership, as a settings card.
 *
 * This is the gate in front of every network scan, so the job of this UI is
 * less "collect a hostname" and more "make the proof easy to complete". Most
 * of the surface is therefore the challenge itself: one method at a time
 * (DNS record, HTML tag or file), copyable values, and a Check button.
 *
 * The status comes from the API and is never derived here, so the chip and
 * the message under it cannot disagree.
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
  Segmented,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api/endpoints";
import { useAsync } from "@/lib/use-async";
import type {
  DomainStatus,
  VerificationMethod,
  VerifiedDomain,
} from "@/lib/api/types";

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

type Method = "dns" | "meta" | "file";

const METHOD_TABS: { value: Method; label: string }[] = [
  { value: "dns", label: "DNS record" },
  { value: "meta", label: "HTML tag" },
  { value: "file", label: "File" },
];

function Challenge({ domain }: { domain: VerifiedDomain }) {
  const i = domain.instructions;
  const [method, setMethod] = useState<Method>("dns");
  return (
    <div className="space-y-4 rounded-xl border border-ink-800 bg-ink-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-relaxed text-fog-400">
          Pick one way to prove you control{" "}
          <span className="text-fog-200">{domain.hostname}</span>.
        </p>
        <Segmented
          ariaLabel="Verification method"
          options={METHOD_TABS}
          value={method}
          onChange={setMethod}
        />
      </div>

      {method === "dns" && (
        <div className="space-y-3">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,1fr)_88px]">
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
          <p className="text-[12px] leading-relaxed text-fog-500">
            Many DNS providers add your domain to the name for you; if yours
            does, enter only the part before{" "}
            <span className="font-mono text-fog-400">.{domain.hostname}</span>.
            Vemirix asks your domain&apos;s own nameservers, so a new record is
            usually found within a minute. A DNS proof also covers every
            subdomain.
          </p>
        </div>
      )}

      {method === "meta" && (
        <div className="space-y-3">
          <CopyRow label="Add to the <head> of" value={i.meta_url} />
          <CopyRow label="This tag" value={i.meta_tag} />
          <p className="text-[12px] leading-relaxed text-fog-500">
            Put it in your root layout or <span className="font-mono">index.html</span>,
            then deploy. It has to be in the HTML the server sends, inside{" "}
            <span className="font-mono">&lt;head&gt;</span>.
          </p>
        </div>
      )}

      {method === "file" && (
        <div className="space-y-3">
          <CopyRow label="At this URL" value={i.http_url} />
          <CopyRow label="Containing exactly" value={i.http_file_contents} />
          <p className="text-[12px] leading-relaxed text-fog-500">
            In most frameworks, put the file in{" "}
            <span className="font-mono">public/.well-known/</span>. It has to
            contain the token and nothing else.
          </p>
        </div>
      )}
    </div>
  );
}

const STATUS: Record<
  DomainStatus,
  { label: string; tone: "iris" | "neutral" | "pass" }
> = {
  verified: { label: "Verified", tone: "pass" },
  expired: { label: "Expired", tone: "neutral" },
  failed: { label: "Not found", tone: "neutral" },
  pending: { label: "Not checked", tone: "neutral" },
};

const METHOD_LABEL: Record<VerificationMethod, string> = {
  dns_txt: "DNS record",
  html_meta: "HTML tag",
  http_file: "file",
};

function shortDate(value: string | null): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function summary(domain: VerifiedDomain): string {
  switch (domain.status) {
    case "verified":
      return (
        `Verified by ${domain.method ? METHOD_LABEL[domain.method] : "check"}` +
        (domain.covers_subdomains ? ", subdomains included" : "") +
        (domain.expires_at ? ` · renews automatically after ${shortDate(domain.expires_at)}` : "")
      );
    case "expired":
      return "Verification is older than 30 days. It is re-checked before the next scan, or check it now.";
    case "failed":
      return "Not verified. The last check did not find the token, so this host will not be scanned.";
    default:
      return "Not verified yet. Publish the token below, then check.";
  }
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
  const confirm = useConfirm();
  const [open, setOpen] = useState(domain.status !== "verified");
  const [checking, setChecking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setChecking(true);
    setError(null);
    try {
      const updated = await api.domains.verify(workspaceId, domain.id);
      if (updated.status === "verified") setOpen(false);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check could not be run.");
    } finally {
      setChecking(false);
    }
  }

  async function remove() {
    const ok = await confirm({
      title: `Remove ${domain.hostname}?`,
      message: "Scans will stop checking this site.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    setRemoving(true);
    try {
      await api.domains.remove(workspaceId, domain.id);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove the domain.");
      setRemoving(false);
    }
  }

  const status = STATUS[domain.status];
  // Shown beside a verified status only when a re-check could not complete;
  // otherwise it is the reason the check failed.
  const note = error ?? domain.last_error;

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] text-fog-100">{domain.hostname}</p>
          <p className="text-[12px] text-fog-500">{summary(domain)}</p>
        </div>

        <Chip tone={status.tone}>{status.label}</Chip>

        <Button variant="secondary" size="sm" onClick={() => setOpen((v) => !v)}>
          {open ? "Hide" : "Show"} setup
        </Button>
        <Button size="sm" onClick={() => void check()} disabled={checking}>
          {checking ? "Checking…" : domain.status === "verified" ? "Re-check" : "Check now"}
        </Button>
        <button
          type="button"
          onClick={() => void remove()}
          disabled={removing}
          aria-label={`Remove ${domain.hostname}`}
          title="Remove"
          className="flex size-8 items-center justify-center rounded-lg text-fog-500 transition-colors hover:bg-ink-850 hover:text-fog-200"
        >
          <Icon.Close width={14} height={14} />
        </button>
      </div>

      {note && (domain.status !== "verified" || error) && (
        <div className="mt-3">
          <ErrorNote>{note}</ErrorNote>
        </div>
      )}
      {note && domain.status === "verified" && !error && (
        <p className="mt-2 flex items-start gap-1.5 text-[12px] text-fog-400">
          <Icon.Alert width={13} height={13} className="mt-0.5 shrink-0" />
          {note} The existing verification still stands.
        </p>
      )}

      {open && (
        <div className="mt-4">
          <Challenge domain={domain} />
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
