"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Button, Chip, SeverityChip } from "@/components/ui/primitives";
import { EvidenceBlock } from "@/components/app/bits";
import { CATEGORY_LABELS, confidenceBand } from "@/lib/severity";
import type { Finding } from "@/lib/api/types";

/**
 * Finding detail, as a right-hand drawer rather than a route.
 *
 * Triage is a scanning task: you move down a list, open one, decide, move on.
 * A drawer keeps the list in place and the position in it, which a full page
 * navigation destroys.
 */
export function FindingDrawer({
  finding,
  onClose,
  onNavigate,
  position,
}: {
  finding: Finding;
  onClose: () => void;
  onNavigate: (delta: 1 | -1) => void;
  position: { index: number; total: number };
}) {
  const [copied, setCopied] = useState(false);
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      // Leave browser and OS shortcuts (Cmd+K, Ctrl+J) and dialogs above
      // this one alone.
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (e.key === "Escape") onClose();
      if (e.key === "j" || e.key === "ArrowDown") onNavigate(1);
      if (e.key === "k" || e.key === "ArrowUp") onNavigate(-1);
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
      <div
        className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={finding.title}
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[600px] flex-col border-l border-ink-750 bg-ink-900 shadow-2xl focus:outline-none"
      >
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
        <div className="flex items-center justify-between gap-3 border-t border-ink-750 px-5 py-3.5">
          <span className="text-[12px] text-fog-500">
            {position.index + 1} of {position.total} ·{" "}
            <kbd className="rounded border border-ink-700 px-1 font-mono text-[10.5px]">j</kbd>{" "}
            <kbd className="rounded border border-ink-700 px-1 font-mono text-[10.5px]">k</kbd>{" "}
            to move
          </span>
          <Button variant="secondary" size="sm" disabled title="Coming with finding lifecycle">
            Suppress
          </Button>
        </div>
      </aside>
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
