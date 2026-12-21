"use client";

import { findingAgentPrompt, findingMarkdown, githubIssueUrl } from "@/lib/finding-export";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Button, Chip, SeverityChip } from "@/components/ui/primitives";
import { EvidenceBlock } from "@/components/app/bits";
import { CATEGORY_LABELS, confidenceBand } from "@/lib/severity";
import { FixPanel } from "@/components/app/fix-panel";
import { FindingWorkflow, type TrackingControls } from "@/components/app/finding-workflow";
import { canFixWithAi } from "@/lib/fixes";
import type { DismissKind, Finding, FixAttempt, GitHubAppInfo } from "@/lib/api/types";

type FindingDetailProps = {
  finding: Finding;
  onClose: () => void;
  onNavigate: (delta: 1 | -1) => void;
  /** Dismiss the finding; rejects with the error to show. */
  onDismiss?: (kind: DismissKind, reason: string) => Promise<void>;
  /** Count a dismissed finding again. */
  onRestore?: () => Promise<void>;
  /** Show the finding's place on the architecture map. */
  onShowOnMap?: () => void;
  /** The component the finding sits in, by name ("InvoiceService"). */
  componentName?: string | null;
  /** owner/name, for "Open GitHub issue". */
  repoFullName?: string | null;
  /** "Fix with AI", where the server and the scan support it. */
  ai?: { app: GitHubAppInfo; fix: FixAttempt | null; onFix: () => Promise<void> };
  /** Status and assignee, where the page can change them. */
  tracking?: TrackingControls;
  position: { index: number; total: number };
};

/**
 * Finding detail, as a right-hand drawer rather than a route: on a phone, and
 * anywhere the list and the detail cannot sit side by side.
 *
 * Triage is a scanning task: you move down a list, open one, decide, move on.
 * A drawer keeps the list in place and the position in it, which a full page
 * navigation destroys.
 */
export function FindingDrawer(props: FindingDetailProps) {
  const panelRef = useRef<HTMLElement>(null);

  // Move focus into the drawer when it opens, and give it back to the row
  // that opened it on close, so keyboard and screen-reader users keep their
  // place in the list. The page behind does not scroll while it is open.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
        onClick={props.onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={props.finding.title}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[600px] flex-col border-l border-ink-750 bg-ink-900 shadow-2xl focus:outline-none"
      >
        <FindingDetail {...props} />
      </aside>
    </>
  );
}

/**
 * The finding's header, body and actions, without a frame: the drawer puts it
 * over the page, the scan page's Findings tab beside the list.
 */
export function FindingDetail({
  finding,
  onClose,
  onNavigate,
  onDismiss,
  onRestore,
  onShowOnMap,
  componentName,
  repoFullName,
  ai,
  tracking,
  position,
}: FindingDetailProps) {
  const [copied, setCopied] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const issueUrl = githubIssueUrl(finding, repoFullName);

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(findingAgentPrompt(finding, repoFullName));
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  }

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(findingMarkdown(finding, repoFullName));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  }
  const [dismissing, setDismissing] = useState(false);

  // A different finding starts with the dismiss form closed.
  useEffect(() => setDismissing(false), [finding.id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Leave browser and OS shortcuts (Cmd+K, Ctrl+J) and dialogs above
      // this one alone.
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      // Typing a reason must not move to another finding.
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.tagName === "SELECT" || t.isContentEditable)) {
        if (e.key === "Escape") setDismissing(false);
        return;
      }
      if (e.key === "Escape") onClose();
      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        onNavigate(1);
      }
      if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        onNavigate(-1);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, onNavigate]);

  const location = finding.file_path
    ? `${finding.file_path}${finding.line_start ? `:${finding.line_start}` : ""}${
        finding.line_end && finding.line_end !== finding.line_start
          ? `-${finding.line_end}`
          : ""
      }${finding.commit_sha ? ` @ ${finding.commit_sha.slice(0, 12)}` : ""}`
    : null;

  async function copyLocation() {
    if (!location) return;
    try {
      await navigator.clipboard.writeText(location);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — not worth surfacing */
    }
  }

  return (
    <>
        {/* header */}
        <div className="flex items-start gap-3 border-b border-ink-750 px-5 py-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityChip severity={finding.severity} />
              <Chip>{CATEGORY_LABELS[finding.category]}</Chip>
              <Chip>{confidenceBand(finding.confidence).toLowerCase()} confidence</Chip>
              {finding.cve_id && <Chip tone="iris">{finding.cve_id}</Chip>}
              {finding.commit_sha && <Chip tone="iris">git history</Chip>}
            </div>
            <h2 className="mt-2.5 text-[16px] font-semibold leading-snug text-fog-100">
              {finding.title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={() => onNavigate(-1)}
              aria-label="Previous finding"
              className="rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
            >
              <Icon.ChevronDown width={16} height={16} className="rotate-180" />
            </button>
            <button
              onClick={() => onNavigate(1)}
              aria-label="Next finding"
              className="rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
            >
              <Icon.ChevronDown width={16} height={16} />
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="ml-1 rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
            >
              <Icon.Close />
            </button>
          </div>
        </div>

        {/* body */}
        <div className="thin-scroll flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {(location || componentName) && (
          <div className="space-y-2">
          {componentName && (
            <p className="flex items-center gap-1.5 text-[12.5px] text-fog-500">
              <Icon.Repo width={13} height={13} />
              In <span className="font-medium text-fog-300">{componentName}</span>
            </p>
          )}
          {location && (
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-ink-750 bg-ink-850 px-3 py-2 font-mono text-[12.5px] text-fog-200">
                {location}
              </code>
              <button
                onClick={() => void copyLocation()}
                aria-label="Copy file path"
                className="rounded-lg border border-ink-750 p-2 text-fog-500 transition-colors hover:border-ink-700 hover:text-fog-200"
              >
                {copied ? (
                  <Icon.Check width={15} height={15} className="text-[var(--color-sev-pass)]" />
                ) : (
                  <Icon.Copy width={15} height={15} />
                )}
              </button>
            </div>
          )}
          </div>
          )}

          {tracking && !finding.suppressed && <FindingWorkflow finding={finding} {...tracking} />}

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void copyMarkdown()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-750 px-2.5 py-1.5 text-[12.5px] text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
            >
              {copiedMd ? (
                <Icon.Check width={13} height={13} className="text-[var(--color-sev-pass)]" />
              ) : (
                <Icon.Copy width={13} height={13} />
              )}
              {copiedMd ? "Copied" : "Copy as Markdown"}
            </button>
            <button
              onClick={() => void copyPrompt()}
              title="Copy an instruction to paste into Claude Code, Cursor or another coding agent"
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-750 px-2.5 py-1.5 text-[12.5px] text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
            >
              {copiedPrompt ? (
                <Icon.Check width={13} height={13} className="text-[var(--color-sev-pass)]" />
              ) : (
                <Icon.Sparkles width={13} height={13} />
              )}
              {copiedPrompt ? "Copied" : "Copy fix prompt for your agent"}
            </button>
            {issueUrl && (
              <a
                href={issueUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-750 px-2.5 py-1.5 text-[12.5px] text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
              >
                <Icon.Github width={13} height={13} />
                Open GitHub issue
              </a>
            )}
          </div>

          {ai && (ai.fix || canFixWithAi(finding)) && (
            <FixPanel findingId={finding.id} fix={ai.fix} app={ai.app} onFix={ai.onFix} />
          )}

          <Section title="What was found">
            <p className="text-[14px] leading-relaxed text-fog-300">
              {finding.description}
            </p>
          </Section>

          {finding.evidence && (
            <Section title="Evidence">
              <EvidenceBlock evidence={finding.evidence} location={location} />
              {finding.category === "secrets" && (
                <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-fog-500">
                  <Icon.Lock width={13} height={13} className="mt-0.5 shrink-0" />
                  Masked at detection. The raw value is never stored or sent to a
                  model.
                </p>
              )}
            </Section>
          )}

          {finding.ai_explanation && (
            <Section
              title="Why this matters here"
              badge={
                <Chip tone="iris">
                  <Icon.Sparkles width={11} height={11} />
                  AI
                </Chip>
              }
            >
              <p className="text-[14px] leading-relaxed text-fog-300">
                {finding.ai_explanation}
              </p>
            </Section>
          )}

          {finding.remediation && (
            <Section title="Remediation">
              <p className="text-[14px] leading-relaxed text-fog-300">
                {finding.remediation}
              </p>
            </Section>
          )}

          {finding.ai_fix_step && (
            <Section
              title="Fix plan"
              badge={
                <Chip tone="iris">
                  <Icon.Sparkles width={11} height={11} />
                  AI
                </Chip>
              }
            >
              <pre className="whitespace-pre-wrap rounded-lg border border-ink-750 bg-ink-850 px-4 py-3 font-sans text-[13.5px] leading-relaxed text-fog-300">
                {finding.ai_fix_step}
              </pre>
            </Section>
          )}

          {finding.suppressed && finding.suppressed_reason && !finding.agent_verdict && (
            <Section title="Left out of the score">
              <p className="text-[14px] leading-relaxed text-fog-300">
                {finding.suppressed_reason}
              </p>
            </Section>
          )}

          {/* The triage agent's verdict, when it looked at this finding. */}
          {finding.agent_verdict && (
            <Section
              title="AI triage"
              badge={
                <Chip tone="iris">
                  <Icon.Sparkles width={11} height={11} />
                  {finding.agent_reported ? "Found by AI" : "Verdict"}
                </Chip>
              }
            >
              <p className="text-[14px] font-medium capitalize text-fog-100">
                {finding.agent_verdict.replace(/_/g, " ")}
                {finding.agent_confidence !== null &&
                  finding.agent_confidence !== undefined && (
                    <span className="ml-2 text-[12.5px] font-normal text-fog-500">
                      confidence {finding.agent_confidence.toFixed(2)}
                    </span>
                  )}
              </p>
              {finding.agent_rationale && (
                <p className="mt-2 text-[14px] leading-relaxed text-fog-300">
                  {finding.agent_rationale}
                </p>
              )}
              {finding.agent_reported && (
                <p className="mt-2 text-[12.5px] text-fog-500">
                  No scanner reported this. The agent found it reading the code, and the
                  line quoted as evidence was checked against the file.
                </p>
              )}
              {finding.suppressed && (
                <p className="mt-2 text-[12.5px] text-fog-500">
                  Left out of the risk score and the PDF report. If this call is wrong,
                  the finding is still here to act on.
                </p>
              )}
            </Section>
          )}

          <Section title="Details">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13px]">
              <Detail label="Fingerprint" value={finding.fingerprint} mono />
              <Detail label="Confidence" value={confidenceBand(finding.confidence)} />
              {finding.cve_id && <Detail label="CVE" value={finding.cve_id} mono />}
              {finding.cvss_score !== null && (
                <Detail label="CVSS" value={String(finding.cvss_score)} />
              )}
              <Detail label="Category" value={CATEGORY_LABELS[finding.category]} />
              <Detail label="Severity" value={finding.severity} />
            </dl>
          </Section>
        </div>

        {/* footer */}
        {dismissing && onDismiss ? (
          <DismissForm
            onCancel={() => setDismissing(false)}
            onSubmit={async (kind, reason) => {
              await onDismiss(kind, reason);
              setDismissing(false);
            }}
          />
        ) : (
          <div className="flex items-center justify-between gap-3 border-t border-ink-750 px-5 py-3.5">
            <span className="text-[12px] text-fog-500">
              {position.index + 1} of {position.total} ·{" "}
              <kbd className="rounded border border-ink-700 px-1 font-mono text-[10.5px]">j</kbd>{" "}
              <kbd className="rounded border border-ink-700 px-1 font-mono text-[10.5px]">k</kbd>{" "}
              to move
            </span>
            <div className="flex items-center gap-2">
              {onShowOnMap && (
                <Button variant="ghost" size="sm" onClick={onShowOnMap}>
                  Show on map
                </Button>
              )}
              {finding.suppressed
                ? onRestore && <RestoreButton onRestore={onRestore} />
                : onDismiss && (
                    <Button variant="secondary" size="sm" onClick={() => setDismissing(true)}>
                      Dismiss
                    </Button>
                  )}
            </div>
          </div>
        )}
    </>
  );
}

function Section({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-center gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-fog-500">
          {title}
        </h3>
        {badge}
      </div>
      {children}
    </section>
  );
}

function Detail({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-fog-500">{label}</dt>
      <dd className={mono ? "mt-0.5 font-mono text-fog-200" : "mt-0.5 capitalize text-fog-200"}>
        {value}
      </dd>
    </div>
  );
}

function RestoreButton({ onRestore }: { onRestore: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-3">
      {error && <span className="text-[12px] text-[var(--color-sev-critical)]">{error}</span>}
      <Button
        variant="secondary"
        size="sm"
        loading={busy}
        title="Put it back in the score, here and in future scans"
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await onRestore();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Could not restore it");
          } finally {
            setBusy(false);
          }
        }}
      >
        Count it again
      </Button>
    </div>
  );
}

const KINDS: { value: DismissKind; label: string; hint: string }[] = [
  { value: "false_positive", label: "False positive", hint: "The scanner is wrong about this." },
  { value: "accepted_risk", label: "Accepted risk", hint: "It is real, and we accept it." },
];

/** Why the finding is being dismissed, asked inline in the drawer footer. */
function DismissForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (kind: DismissKind, reason: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<DismissKind>("false_positive");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="space-y-3 border-t border-ink-750 px-5 py-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await onSubmit(kind, reason);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not dismiss it");
          setBusy(false);
        }
      }}
    >
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-fog-500">
          Dismiss this finding
        </legend>
        {KINDS.map((k) => (
          <label
            key={k.value}
            className={`cursor-pointer rounded-lg border px-3 py-2 transition-colors ${
              kind === k.value
                ? "border-iris-500 bg-iris-500/10"
                : "border-ink-750 hover:border-ink-700"
            }`}
          >
            <input
              type="radio"
              name="dismiss-kind"
              value={k.value}
              checked={kind === k.value}
              onChange={() => setKind(k.value)}
              className="sr-only"
            />
            <span className="block text-[13px] font-medium text-fog-100">{k.label}</span>
            <span className="block text-[11.5px] text-fog-500">{k.hint}</span>
          </label>
        ))}
      </fieldset>
      <label className="block">
        <span className="sr-only">Reason</span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={2000}
          rows={2}
          placeholder="Why? (optional, shown to your team)"
          className="w-full resize-none rounded-lg border border-ink-750 bg-ink-850 px-3 py-2 text-[13px] text-fog-100 placeholder:text-fog-600 focus:border-iris-500 focus:outline-none"
        />
      </label>
      <p className="text-[11.5px] leading-relaxed text-fog-500">
        It leaves the score now, and later scans of this repository dismiss the
        same finding in the same file too.
      </p>
      {error && <p className="text-[12.5px] text-[var(--color-sev-critical)]">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={busy}>
          Dismiss
        </Button>
      </div>
    </form>
  );
}
