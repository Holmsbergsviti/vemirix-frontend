"use client";

import { useEffect, useState } from "react";
import { Button, Chip, ErrorNote, Spinner } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icons";
import { ApiError, type FixAttempt, type GitHubAppInfo } from "@/lib/api/types";
import { cx } from "@/lib/format";
import { diffLineKind, isFixActive, type DiffLineKind } from "@/lib/fixes";

const LINE_STYLE: Record<DiffLineKind, string> = {
  add: "bg-[color-mix(in_srgb,var(--color-sev-pass)_12%,transparent)] text-[var(--color-sev-pass)]",
  remove:
    "bg-[color-mix(in_srgb,var(--color-sev-critical)_12%,transparent)] text-[var(--color-sev-critical)]",
  hunk: "text-iris-300",
  file: "text-fog-500",
  context: "text-fog-300",
};

/**
 * "Fix with AI" on one finding: start it, watch it, open its pull request.
 * Nothing changes on the default branch until a person merges.
 */
export function FixPanel({
  findingId,
  fix,
  app,
  onFix,
}: {
  findingId: string;
  /** The newest attempt for this finding, if any. */
  fix: FixAttempt | null;
  app: GitHubAppInfo;
  onFix: () => Promise<void>;
}) {
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; install: boolean } | null>(null);
  useEffect(() => setError(null), [findingId]);

  async function start() {
    const ok = await confirm({
      title: "Fix this with AI?",
      message:
        "AI writes the change and opens a pull request for you to review. On a public repository, anyone can see that pull request.",
      confirmLabel: "Open a fix PR",
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await onFix();
    } catch (e) {
      setError({
        text: e instanceof Error ? e.message : "Could not start the fix",
        install: e instanceof ApiError && e.status === 422,
      });
    } finally {
      setBusy(false);
    }
  }

  const button = (label: string) => (
    <Button size="sm" loading={busy} disabled={!app.fix_enabled} onClick={() => void start()}>
      {!busy && <Icon.Sparkles width={13} height={13} />}
      {label}
    </Button>
  );

  return (
    <div className="space-y-3 rounded-lg border border-ink-750 bg-ink-850 px-4 py-3.5">
      {!fix && (
        <div className="flex flex-wrap items-center gap-3">
          {button("Fix with AI")}
          <span className="text-[12.5px] text-fog-500">
            {app.fix_enabled
              ? "Opens a pull request. You decide on the merge."
              : app.fix_unavailable_reason ?? "Not set up on this server yet."}
          </span>
        </div>
      )}

      {fix && isFixActive(fix) && (
        <p role="status" className="flex items-center gap-2 text-[13px] text-fog-200">
          <Spinner />
          {fix.status === "queued" ? "Waiting to start…" : "Writing the fix and scanning it again…"}
        </p>
      )}

      {fix?.status === "failed" && (
        <>
          <p className="text-[13px] leading-relaxed text-fog-300">
            <span className="font-medium text-fog-100">No fix this time. </span>
            {fix.error_message ?? "Something went wrong."}
          </p>
          {button("Try again")}
        </>
      )}

      {fix?.status === "succeeded" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {fix.pr_url ? (
              <a
                href={fix.pr_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-iris-300 hover:text-iris-200"
              >
                <Icon.Github width={14} height={14} />
                Fix PR #{fix.pr_number}
              </a>
            ) : (
              <span className="text-[13.5px] font-medium text-fog-200">
                Fix PR #{fix.pr_number}
              </span>
            )}
            {fix.verification === "verified" ? (
              <Chip tone="pass">Gone on rescan</Chip>
            ) : (
              <Chip>Check by hand</Chip>
            )}
            <button
              onClick={() => void start()}
              disabled={busy || !app.fix_enabled}
              className="ml-auto text-[12.5px] text-fog-500 transition-colors hover:text-fog-200 disabled:opacity-50"
            >
              Fix again
            </button>
          </div>
          {fix.summary && (
            <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-fog-300">
              {fix.summary}
            </p>
          )}
          {fix.diff && (
            <pre
              aria-label="The change"
              className="thin-scroll max-h-80 overflow-auto rounded-lg border border-ink-750 bg-ink-950 py-2 font-mono text-[12px] leading-relaxed"
            >
              <code className="block w-max min-w-full">
                {fix.diff.replace(/\n$/, "").split("\n").map((line, i) => (
                  <span key={i} className={cx("block px-3.5", LINE_STYLE[diffLineKind(line)])}>
                    {line || " "}
                  </span>
                ))}
              </code>
            </pre>
          )}
        </>
      )}

      {error && <ErrorNote>{error.text}</ErrorNote>}
      {error?.install && app.install_url && (
        <a
          href={app.install_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[12.5px] text-iris-300 hover:text-iris-200"
        >
          <Icon.Github width={13} height={13} />
          GitHub App settings
        </a>
      )}
    </div>
  );
}
