"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FindingDetail, FindingDrawer } from "@/components/app/finding-drawer";
import { EmptyState, SearchInput, Segmented, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { latestFix } from "@/lib/fixes";
import { WorkflowBadge } from "@/components/app/finding-workflow";
import { WORKFLOW_FILTERS, matchesWorkflow, type WorkflowFilter } from "@/lib/finding-status";
import type {
  DismissKind,
  Finding,
  FindingTrackingPatch,
  FixAttempt,
  GitHubAppInfo,
  Severity,
  WorkspaceMember,
} from "@/lib/api/types";
import { cx } from "@/lib/format";
import {
  GROUP_BY,
  SEVERITY_LABEL,
  bySeverity,
  groupFindings,
  type GroupBy,
  type SeverityFilter,
} from "@/lib/findings-group";
import { useMediaQuery } from "@/lib/use-media-query";
import { downloadText, findingsToCsv, findingsToJson } from "@/lib/finding-export";

export { GROUP_BY, groupFindings, type GroupBy, type SeverityFilter } from "@/lib/findings-group";

/**
 * The Findings tab: the list on the left, grouped and filtered, and the open
 * finding beside it. Nothing slides over the list on a wide screen, so moving
 * down it (j / k or the arrow keys) never loses the place. On a narrow screen
 * the finding opens as a drawer instead.
 */
export function FindingsWorkbench({
  findings,
  ruledOut,
  loading,
  error,
  severity,
  onSeverity,
  groupBy,
  onGroupBy,
  selectedId,
  onSelect,
  componentNames,
  onDismiss,
  onRestore,
  onShowOnMap,
  repoFullName,
  ai,
  tracking,
  exportName,
}: {
  findings: Finding[];
  ruledOut: Finding[];
  loading: boolean;
  error: string | null;
  severity: SeverityFilter;
  onSeverity: (s: SeverityFilter) => void;
  groupBy: GroupBy;
  onGroupBy: (g: GroupBy) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  componentNames: Record<string, string>;
  onDismiss: (id: string, kind: DismissKind, reason: string) => Promise<void>;
  onRestore: (id: string) => Promise<void>;
  onShowOnMap: (finding: Finding) => void;
  /** owner/name, for "Open GitHub issue". */
  repoFullName?: string | null;
  /** "Fix with AI": the server's setup, this scan's fixes, and how to start one. */
  ai?: { app: GitHubAppInfo; fixes: FixAttempt[] | null; onFix: (id: string) => Promise<void> };
  /** Status and assignee: the workspace's members, who "me" is, and how to save. */
  tracking?: {
    members: WorkspaceMember[];
    meId: string | null;
    onChange: (id: string, patch: FindingTrackingPatch) => Promise<void>;
  };
  /** File name stem for exports, e.g. "vemirix-acme-api-3d8b07e". */
  exportName?: string;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const [query, setQuery] = useState("");
  const [workflow, setWorkflow] = useState<WorkflowFilter>("all");
  const [showRuledOut, setShowRuledOut] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const counts = useMemo(() => {
    const c: Partial<Record<Severity, number>> = {};
    for (const f of findings) c[f.severity] = (c[f.severity] ?? 0) + 1;
    return c;
  }, [findings]);

  const visible = useMemo(() => {
    let list = [...findings, ...(showRuledOut ? ruledOut : [])];
    if (severity !== "all") list = list.filter((f) => f.severity === severity);
    if (workflow !== "all") list = list.filter((f) => matchesWorkflow(f, workflow, tracking?.meId ?? null));
    const q = query.trim().toLowerCase();
    if (q)
      list = list.filter(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          (f.file_path ?? "").toLowerCase().includes(q) ||
          (f.cve_id ?? "").toLowerCase().includes(q),
      );
    return list;
  }, [findings, ruledOut, showRuledOut, severity, query, workflow, tracking?.meId]);

  const groups = useMemo(() => {
    const open = groupFindings(visible.filter((f) => !f.suppressed), groupBy, componentNames);
    const out = visible.filter((f) => f.suppressed);
    if (out.length) open.push({ key: "__ruled_out", label: "Left out of the score", items: out.sort(bySeverity) });
    return open;
  }, [visible, groupBy, componentNames]);

  // The order j / k walks: the list as shown, collapsed groups skipped.
  const order = useMemo(
    () => groups.flatMap((g) => (collapsed.has(g.key) ? [] : g.items)),
    [groups, collapsed],
  );

  // A finding picked elsewhere (map, overview) that a filter hides: clear the
  // filters rather than show a detail with no row.
  const selected = selectedId ? [...findings, ...ruledOut].find((f) => f.id === selectedId) ?? null : null;
  useEffect(() => {
    if (!selected) return;
    if (selected.suppressed && !showRuledOut) setShowRuledOut(true);
    if (severity !== "all" && selected.severity !== severity) onSeverity("all");
    if (!matchesWorkflow(selected, workflow, tracking?.meId ?? null)) setWorkflow("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // On a wide screen something is always open: the first finding to start.
  useEffect(() => {
    if (wide && !selectedId && order.length) onSelect(order[0].id);
  }, [wide, selectedId, order, onSelect]);

  const index = selected ? order.findIndex((f) => f.id === selected.id) : -1;
  const navigate = useCallback(
    (delta: 1 | -1) => {
      if (!order.length) return;
      const next = order[Math.min(order.length - 1, Math.max(0, index + delta))];
      if (next) onSelect(next.id);
    },
    [order, index, onSelect],
  );

  // Keep the open row in view while stepping with the keyboard.
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-finding="${CSS.escape(selectedId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const toggle = (key: string) =>
    setCollapsed((s) => {
      const n = new Set(s);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });

  const detailProps = selected && {
    finding: selected,
    position: { index: Math.max(0, index), total: order.length },
    onNavigate: navigate,
    onClose: () => onSelect(null),
    onDismiss: (kind: DismissKind, reason: string) => onDismiss(selected.id, kind, reason),
    onRestore: () => onRestore(selected.id),
    onShowOnMap: selected.arch_node_id ? () => onShowOnMap(selected) : undefined,
    componentName: selected.arch_node_id ? componentNames[selected.arch_node_id] ?? null : null,
    repoFullName,
    ai: ai && {
      app: ai.app,
      fix: latestFix(ai.fixes, selected.id),
      onFix: () => ai.onFix(selected.id),
    },
    tracking: tracking && {
      members: tracking.members,
      meId: tracking.meId,
      onChange: (patch: FindingTrackingPatch) => tracking.onChange(selected.id, patch),
    },
  };

  function exportAs(kind: "csv" | "json") {
    const stem = exportName ?? "vemirix-findings";
    if (kind === "csv") downloadText(`${stem}.csv`, findingsToCsv(visible), "text/csv;charset=utf-8");
    else downloadText(`${stem}.json`, findingsToJson(visible), "application/json");
  }

  return (
    <div className="grid min-h-0 grid-cols-1 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)]">
      {/* ── the list ─────────────────────────────────────────── */}
      <div className="min-w-0 border-ink-850 lg:border-r">
        <div className="space-y-2.5 border-b border-ink-850 px-4 py-3 sm:px-5">
          <SearchInput value={query} onChange={setQuery} placeholder="Filter by title, path or CVE" className="w-full" />
          <div className="thin-scroll -mx-1 overflow-x-auto px-1 py-0.5">
            <Segmented<SeverityFilter>
              ariaLabel="Filter by severity"
              value={severity}
              onChange={onSeverity}
              options={[
                { value: "all", label: "All", count: findings.length },
                ...(["critical", "high", "medium", "low", "info"] as const)
                  .filter((s) => counts[s])
                  .map((s) => ({ value: s, label: SEVERITY_LABEL[s], count: counts[s] })),
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-fog-500">
            {tracking && (
              <select
                aria-label="Filter by owner or status"
                value={workflow}
                onChange={(e) => setWorkflow(e.target.value as WorkflowFilter)}
                className="h-7 rounded-md border border-ink-750 bg-ink-850 px-1.5 text-[12px] text-fog-200 focus:border-iris-500 focus:outline-none"
              >
                {WORKFLOW_FILTERS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            )}
            <span>Group by</span>
            <div className="inline-flex gap-1">
              {GROUP_BY.map((g) => (
                <button
                  key={g}
                  onClick={() => onGroupBy(g)}
                  aria-pressed={groupBy === g}
                  className={cx(
                    "rounded-md px-2 py-0.5 capitalize transition-colors",
                    groupBy === g ? "bg-ink-750 text-fog-100" : "text-fog-400 hover:text-fog-200",
                  )}
                >
                  {g === "type" ? "type" : g}
                </button>
              ))}
            </div>
            {visible.length > 0 && (
              <span className="ml-auto inline-flex items-center gap-1" aria-label="Export the findings shown">
                <Icon.Download width={12} height={12} />
                <button onClick={() => exportAs("csv")} className="text-fog-400 hover:text-fog-200" title="Download the findings shown as CSV">
                  CSV
                </button>
                <span aria-hidden="true">·</span>
                <button onClick={() => exportAs("json")} className="text-fog-400 hover:text-fog-200" title="Download the findings shown as JSON">
                  JSON
                </button>
              </span>
            )}
            {ruledOut.length > 0 && (
              <button
                onClick={() => setShowRuledOut((v) => !v)}
                aria-pressed={showRuledOut}
                className="inline-flex items-center gap-1 text-iris-300 hover:text-iris-200"
              >
                <Icon.Sparkles width={12} height={12} />
                {showRuledOut ? "Hide" : "Show"} {ruledOut.length} left out
              </button>
            )}
          </div>
        </div>

        <div ref={listRef} className="thin-scroll lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto">
          {loading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : error ? (
            <p className="p-5 text-[13px] text-[var(--color-sev-critical)]">{error}</p>
          ) : groups.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Icon.ShieldCheck />}
                title={findings.length === 0 ? "No findings in this scan" : "Nothing matches these filters"}
                body={findings.length === 0 ? "Nothing found by the checks that ran." : undefined}
              />
            </div>
          ) : (
            groups.map((g) => {
              const isCollapsed = collapsed.has(g.key);
              return (
                <section key={g.key} aria-label={g.label}>
                  <button
                    onClick={() => toggle(g.key)}
                    aria-expanded={!isCollapsed}
                    className="sticky top-0 z-[1] flex w-full items-center gap-2 border-b border-ink-850 bg-ink-900/95 px-4 py-2 text-left backdrop-blur sm:px-5"
                  >
                    <Icon.ChevronDown
                      width={13}
                      height={13}
                      className={cx("shrink-0 text-fog-500 transition-transform", isCollapsed && "-rotate-90")}
                    />
                    {g.severity && <SevDot severity={g.severity} />}
                    <span
                      className={cx(
                        "min-w-0 flex-1 truncate text-[12.5px] font-medium text-fog-200",
                        g.mono && "font-mono text-[12px]",
                      )}
                      title={g.label}
                    >
                      {g.label}
                    </span>
                    <span className="text-[12px] tabular-nums text-fog-500">{g.items.length}</span>
                  </button>
                  {!isCollapsed && (
                    <ul>
                      {g.items.map((f) => (
                        <ListRow
                          key={f.id}
                          finding={f}
                          active={f.id === selectedId}
                          showFile={groupBy !== "file"}
                          onOpen={() => onSelect(f.id)}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })
          )}
        </div>
      </div>

      {/* ── the open finding ──────────────────────────────────── */}
      {wide ? (
        <div className="min-w-0">
          {detailProps ? (
            <div className="sticky top-[6.25rem] flex max-h-[calc(100vh-7rem)] flex-col">
              <FindingDetail {...detailProps} />
            </div>
          ) : (
            !loading && (
              <div className="flex h-full min-h-[320px] items-center justify-center p-8 text-[13px] text-fog-500">
                Pick a finding on the left.
              </div>
            )
          )}
        </div>
      ) : (
        detailProps && <FindingDrawer {...detailProps} />
      )}
    </div>
  );
}

export function SevDot({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ background: `var(--color-sev-${severity})` }}
    />
  );
}

function ListRow({
  finding,
  active,
  showFile,
  onOpen,
}: {
  finding: Finding;
  active: boolean;
  showFile: boolean;
  onOpen: () => void;
}) {
  const where = finding.file_path
    ? `${showFile ? finding.file_path : ""}${finding.line_start ? `${showFile ? ":" : "line "}${finding.line_start}` : ""}`
    : finding.cve_id ?? "";
  return (
    <li data-finding={finding.id}>
      <button
        onClick={onOpen}
        aria-current={active || undefined}
        className={cx(
          "relative flex w-full items-start gap-2.5 border-b border-ink-850/70 px-4 py-2.5 text-left transition-colors sm:px-5",
          active ? "bg-ink-800" : "hover:bg-ink-850/70",
          finding.suppressed && "opacity-60",
        )}
      >
        {active && <span className="absolute inset-y-0 left-0 w-0.5 bg-iris-400" aria-hidden="true" />}
        <SevDot severity={finding.severity} className="mt-1.5" />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] leading-snug text-fog-100">{finding.title}</span>
          {(where || finding.agent_verdict || finding.assignee || (finding.status && finding.status !== "open")) && (
            <span className="mt-0.5 flex items-center gap-2 text-[11.5px] text-fog-500">
              {where && <span className="truncate font-mono">{where}</span>}
              <WorkflowBadge finding={finding} />
              {finding.agent_verdict && (
                <span className="shrink-0 capitalize text-iris-300">{finding.agent_verdict.replace(/_/g, " ")}</span>
              )}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
