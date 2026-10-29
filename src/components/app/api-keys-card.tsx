"use client";

/**
 * Workspace API keys, as a card on the Agents page.
 *
 * A key lets an outside AI agent or CI job use Vemirix as you, in this
 * workspace only. The full key is shown once, right after it is created; only
 * its first characters are kept for display. Revoking takes effect at once.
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
import { useConfirm } from "@/components/ui/confirm-dialog";
import { apiKeys, type ApiKey, type ApiKeyScope, type CreatedApiKey } from "@/lib/api/agent-keys";
import { relativeTime } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";

const SELECT =
  "h-10 rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25";

const EXPIRY_OPTIONS: { value: string; label: string; days: number | null }[] = [
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 },
  { value: "365", label: "1 year", days: 365 },
  { value: "never", label: "Never", days: null },
];

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked; the text is selectable */
    }
  }
  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="flex min-w-[74px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-ink-750 bg-ink-850 px-2 text-[12px] text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
    >
      {copied ? (
        <>
          <Icon.Check width={13} height={13} /> Copied
        </>
      ) : (
        <>
          <Icon.Copy width={13} height={13} /> {label}
        </>
      )}
    </button>
  );
}

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function NewKey({ created, onDone }: { created: CreatedApiKey; onDone: () => void }) {
  return (
    <div className="space-y-2.5 rounded-xl border border-iris-500/30 bg-iris-500/5 p-4">
      <p className="text-[13px] text-fog-200">
        Copy this key now. It is only shown once; if you lose it, revoke it and
        make a new one. The setup snippets above now include it.
      </p>
      <div className="flex items-stretch gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-ink-750 bg-ink-900 px-3 py-2 font-mono text-[12.5px] text-fog-200">
          {created.key}
        </code>
        <CopyButton text={created.key} />
      </div>
      <button type="button" onClick={onDone} className="text-[12.5px] text-fog-400 hover:text-fog-200">
        Done, I saved it
      </button>
    </div>
  );
}

function KeyRow({
  k,
  mine,
  onRevoke,
}: {
  k: ApiKey;
  mine: boolean;
  onRevoke: (k: ApiKey) => void;
}) {
  const expired = k.expires_at !== null && new Date(k.expires_at).getTime() < Date.now();
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-800 text-fog-300">
        <Icon.Key width={14} height={14} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] text-fog-100">
          {k.name}
          {!mine && <span className="text-fog-500"> (another member&apos;s)</span>}
          {k.oauth_client && (
            <Chip tone="pass" className="ml-2 align-middle">
              connector
            </Chip>
          )}
        </p>
        <p className="truncate text-[12px] text-fog-500">
          {!k.oauth_client && (
            <>
              <code className="font-mono">{k.prefix}…</code>
              {" · "}
            </>
          )}
          {k.last_used_at ? `used ${relativeTime(k.last_used_at)}` : "never used"}
          {" · "}
          {k.expires_at
            ? expired
              ? "expired"
              : `expires ${shortDate(k.expires_at)}`
            : "no expiry"}
        </p>
      </div>
      <div className="flex gap-1">
        {k.scopes.map((s) => (
          <Chip key={s} tone={s === "read" ? "neutral" : "iris"}>
            {s}
          </Chip>
        ))}
      </div>
      <Button variant="secondary" size="sm" onClick={() => onRevoke(k)}>
        {k.oauth_client ? "Disconnect" : "Revoke"}
      </Button>
    </li>
  );
}

export function ApiKeysCard({
  workspaceId,
  onCreated,
}: {
  workspaceId: string;
  /** Lets the page drop the fresh key into its setup snippets. */
  onCreated?: (key: string | null) => void;
}) {
  const { user, workspace } = useSession();
  const confirm = useConfirm();
  const keys = useAsync(() => apiKeys.list(workspaceId), [workspaceId]);

  const [name, setName] = useState("");
  const [canScan, setCanScan] = useState(true);
  const [canTriage, setCanTriage] = useState(false);
  const [expiry, setExpiry] = useState("90");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);

  async function create() {
    const value = name.trim();
    if (!value) return;
    setCreating(true);
    setError(null);
    try {
      const scopes: ApiKeyScope[] = ["read"];
      if (canScan) scopes.push("scan");
      if (canTriage) scopes.push("triage");
      const days = EXPIRY_OPTIONS.find((o) => o.value === expiry)?.days ?? 90;
      const result = await apiKeys.create(workspaceId, { name: value, scopes, expires_in_days: days });
      setName("");
      setCreated(result);
      onCreated?.(result.key);
      keys.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The key could not be created.");
    } finally {
      setCreating(false);
    }
  }

  async function revoke(k: ApiKey) {
    const ok = await confirm({
      title: k.oauth_client ? `Disconnect "${k.name}"?` : `Revoke "${k.name}"?`,
      message: k.oauth_client
        ? "The app loses access immediately. To use it again, connect it again from the app and sign in."
        : "Anything using this key stops working immediately. This cannot be undone.",
      confirmLabel: k.oauth_client ? "Disconnect" : "Revoke",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await apiKeys.revoke(workspaceId, k.id);
      if (created?.id === k.id) {
        setCreated(null);
        onCreated?.(null);
      }
      keys.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not revoke the key.");
    }
  }

  const canSeeAll = workspace?.role === "owner" || workspace?.role === "admin";

  return (
    <Card>
      <CardHeader
        title="API keys"
        subtitle={`Act as you, in ${workspace?.name ?? "this workspace"} only`}
      />

      <div className="space-y-3 border-b border-ink-850 px-5 py-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field
              label="New key"
              placeholder="e.g. Claude Code on my laptop"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void create();
              }}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="key-expiry" className="block text-[13px] font-medium text-fog-300">
              Expires
            </label>
            <select
              id="key-expiry"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              className={SELECT}
            >
              {EXPIRY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={() => void create()} disabled={creating || !name.trim()}>
            <Icon.Plus width={15} height={15} />
            {creating ? "Creating…" : "Create key"}
          </Button>
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-fog-300">
          <input
            type="checkbox"
            checked={canScan}
            onChange={(e) => setCanScan(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--color-iris-500)]"
          />
          <span>
            Can start and cancel scans
            <span className="block text-[12.5px] text-fog-500">
              Off: the key can only read repositories, scans and findings.
            </span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-2.5 text-[13px] text-fog-300">
          <input
            type="checkbox"
            checked={canTriage}
            onChange={(e) => setCanTriage(e.target.checked)}
            className="mt-0.5 size-4 accent-[var(--color-iris-500)]"
          />
          <span>
            Can dismiss and restore findings
            <span className="block text-[12.5px] text-fog-500">
              The agent must give a reason, and its dismissals show its key&apos;s name so you can review and undo them.
            </span>
          </span>
        </label>
        {created && (
          <NewKey
            created={created}
            onDone={() => {
              setCreated(null);
            }}
          />
        )}
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>

      {keys.loading ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : keys.error ? (
        <div className="p-5">
          <ErrorNote>{keys.error}</ErrorNote>
        </div>
      ) : (keys.data ?? []).length === 0 ? (
        <p className="px-5 py-6 text-center text-[13px] text-fog-500">
          No keys yet. Create one to connect an agent.
        </p>
      ) : (
        <ul className="divide-y divide-ink-850">
          {(keys.data ?? []).map((k) => (
            <KeyRow
              key={k.id}
              k={k}
              mine={k.user_id === user?.id || k.user_id === "demo-user"}
              onRevoke={(x) => void revoke(x)}
            />
          ))}
        </ul>
      )}

      <p className="border-t border-ink-850 px-5 py-3 text-[12.5px] text-fog-500">
        A key stops working if its owner leaves the workspace.
        {canSeeAll ? " As an owner or admin you see and can revoke every member's keys." : ""}
      </p>
    </Card>
  );
}
