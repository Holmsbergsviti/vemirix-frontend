"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { RiskGauge } from "@/components/app/risk-gauge";
import { ScanStatusPill, SeverityBar } from "@/components/app/bits";
import { ArchitectureMap } from "@/components/app/architecture-map";
import { ScanChangesCard } from "@/components/app/scan-changes";
import { ExecutiveSummaryCard, FixPlanCard } from "@/components/app/ai-summary";
import {
  FindingsWorkbench,
  GROUP_BY,
  SevDot,
  type GroupBy,
  type SeverityFilter,
} from "@/components/app/findings-workbench";
import { Button, Card, CardHeader, Chip, ErrorNote } from "@/components/ui/primitives";
import { PageTabs } from "@/components/ui/tabs";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { useQueryState } from "@/lib/use-query-state";
import { api } from "@/lib/api/endpoints";
import { absoluteTime, cx, duration, shortSha } from "@/lib/format";
import { CATEGORY_LABELS, SEVERITY_ORDER } from "@/lib/severity";
import { isComponent } from "@/lib/architecture";
import { isFixActive } from "@/lib/fixes";
import {
  TERMINAL_STATUSES,
  type Category,
  type DismissKind,
  type Finding,
  type ScanJobSummary,
  type FindingChange,
  type Severity,
} from "@/lib/api/types";

type Tab = "overview" | "findings" | "map";
const TABS: readonly Tab[] = ["overview", "findings", "map"];

/**
 * One scan, as three views instead of one long page:
 * - Overview: the score, what to fix first, the summary and the fix plan;
 *   every count and title on it opens the findings behind it.
 * - Findings: the list beside the open finding (findings-workbench.tsx).
 * - Map: the architecture map, with the selected box's findings beside it.
 * The tab, the open finding and the grouping live in the URL, so a link or a
 * reload lands on the same view.
 */
export default function ScanDetailPage() {
  const { scanId } = useParams<{ scanId: string }>();
  const { workspace, user } = useSession();

  const [tab, setTab] = useQueryState<Tab>("tab", "overview", TABS);
  const [openId, setOpenId] = useQueryState<string>("f", "");
  const [groupBy, setGroupBy] = useQueryState<GroupBy>("group", "severity", GROUP_BY);
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  // A node the architecture map is asked to show (from "Show on map").
  const [mapFocus, setMapFocus] = useState<{ node: string; n: number } | null>(null);

  const scan = useAsync(() => api.scans.get(scanId), [scanId]);
  const inFlight = !!scan.data && !TERMINAL_STATUSES.has(scan.data.status);

  // Opened while the scan is still running: follow it here, so the findings
  // appear without a reload instead of sending the reader elsewhere.
  const reloadScan = scan.reload;
  useEffect(() => {
    if (!inFlight) return;
    const timer = setInterval(reloadScan, 2_500);
    return () => clearInterval(timer);
  }, [inFlight, reloadScan]);

  const succeeded = scan.data?.status === "succeeded";
  // Fetched with the suppressed ones, so what AI triage ruled out is one
  // click away rather than silently gone. Everything else counts only the rest.
  const allFindings = useAsync(
    () => api.scans.findings(scanId, { includeSuppressed: true }),
    [scanId, scan.data?.status],
    { enabled: succeeded },
  );
  const arch = useAsync(() => api.scans.architecture(scanId), [scanId], { enabled: succeeded });

  const open = useMemo(() => (allFindings.data ?? []).filter((f) => !f.suppressed), [allFindings.data]);
  const ruledOut = useMemo(() => (allFindings.data ?? []).filter((f) => f.suppressed), [allFindings.data]);

  const componentNames = useMemo(() => {
    const names: Record<string, string> = {};
    const model = arch.data?.model;
    if (!model) return names;
    for (const s of model.services ?? []) names[s.id] = s.name ?? s.id;
    for (const n of model.nodes ?? [])
      if (n.category === "component") names[n.id] = (n.label as string | undefined) ?? n.id;
    return names;
  }, [arch.data]);

  const repo = useAsync(
    () => api.repos.get(workspace!.id, scan.data!.repo_id),
    [workspace?.id, scan.data?.repo_id],
    { enabled: !!workspace?.id && !!scan.data?.repo_id },
  );

  // "Fix with AI". An older API sends no fix_enabled, and a pull request's own
  // scan is fixed on its branch, so neither offers it.
  const members = useAsync(() => api.workspaces.members(workspace!.id), [workspace?.id], {
    enabled: succeeded && !!workspace?.id,
  });
  const githubApp = useAsync(() => api.github.app(), [], { enabled: succeeded });
  const canFix =
    succeeded && githubApp.data?.fix_enabled !== undefined && !scan.data?.pr_number;
  const fixes = useAsync(() => api.scans.fixes(scanId), [scanId], { enabled: canFix });
  const fixing = (fixes.data ?? []).some(isFixActive);
  const reloadFixes = fixes.reload;
  useEffect(() => {
    if (!fixing) return;
    const timer = setInterval(reloadFixes, 3000);
    return () => clearInterval(timer);
  }, [fixing, reloadFixes]);

  // The repository's other scans, for Older / Newer buttons.
  const siblings = useAsync(
    () => api.repos.scans(workspace!.id, scan.data!.repo_id),
    [workspace?.id, scan.data?.repo_id],
    { enabled: !!workspace?.id && !!scan.data?.repo_id },
  );
  const neighbours = useMemo(() => {
    const list = [...(siblings.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
    const i = list.findIndex((x) => x.id === scanId);
    return {
      newer: i > 0 ? list[i - 1] : null,
      older: i >= 0 && i < list.length - 1 ? list[i + 1] : null,
    };
  }, [siblings.data, scanId]);

  const counts = useMemo(() => {
    const c: Partial<Record<Severity, number>> = {};
    for (const f of open) c[f.severity] = (c[f.severity] ?? 0) + 1;
    return c;
  }, [open]);

  /** Put a changed finding and the rescored scan in place, without a refetch. */
  const applyChange = useCallback(
    (change: FindingChange) => {
      allFindings.mutate((list) =>
        list ? list.map((f) => (f.id === change.finding.id ? change.finding : f)) : list,
      );
      scan.mutate((prev) => ({ ...prev, ...change.scan }));
    },
    [allFindings, scan],
  );

  // Every "open this finding" on the page goes through here.
  const showFinding = useCallback(
    (id: string) => {
      setOpenId(id);
      setTab("findings");
      window.scrollTo({ top: 0 });
    },
    [setOpenId, setTab],
  );
  const showSeverity = (s: SeverityFilter) => {
    setSeverity(s);
    setGroupBy("severity");
    setOpenId(null);
    setTab("findings");
  };
  const showGrouped = (g: GroupBy) => {
    setSeverity("all");
    setGroupBy(g);
    setTab("findings");
  };
  const showOnMap = (f: Finding) => {
    if (!f.arch_node_id) return;
    const node = f.arch_node_id;
    setMapFocus((m) => ({ node, n: (m?.n ?? 0) + 1 }));
    setTab("map");
  };

  async function cancelScan() {
    setCancelling(true);
    try {
      await api.scans.cancel(scanId);
      scan.reload();
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : "Could not cancel the scan");
    } finally {
      setCancelling(false);
    }
  }

  async function downloadReport() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const url = await api.scans.reportUrl(scanId);
      // A download link rather than window.open: a pop-up opened after an
      // await is no longer tied to the click, and browsers block it.
      const a = document.createElement("a");
      a.href = url;
      a.download = `vemirix-report-${shortSha(scan.data?.commit_hash) ?? scanId.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (url.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setDownloadError(
        e instanceof Error ? e.message : "Report download failed. Try again, or re-run the scan.",
      );
    } finally {
      setDownloading(false);
    }
  }

  // On the Map tab, bring the map up under the header so it gets the window.
  useEffect(() => {
    if (tab !== "map") return;
    const bar = document.getElementById("page-tabs");
    if (!bar) return;
    const top = bar.getBoundingClientRect().top + window.scrollY - (window.innerWidth >= 1024 ? 48 : 56);
    window.scrollTo({ top: Math.max(0, top) });
  }, [tab, succeeded]);

  const s = scan.data;
  const onMap = open.filter((f) => f.arch_node_id && isComponent(f.arch_node_id)).length;

  return (
    <>
      <PageHeader
        breadcrumb={[
          { href: "/app/repos", label: "Repositories" },
          ...(repo.data ? [{ href: `/app/repos/${repo.data.id}`, label: repo.data.full_name }] : []),
        ]}
        title={
          <span className="flex flex-wrap items-baseline gap-3">
            Scan
            <span className="font-mono text-[17px] font-normal text-fog-400">
              {shortSha(s?.commit_hash) ?? scanId.slice(0, 8)}
            </span>
          </span>
        }
        meta={
          s && (
            <>
              <ScanStatusPill status={s.status} />
              <Chip>{s.branch}</Chip>
              {s.pr_number != null && repo.data && (
                <a
                  href={`https://github.com/${repo.data.full_name}/pull/${s.pr_number}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Chip>
                    <Icon.Github width={11} height={11} />
                    PR #{s.pr_number}
                  </Chip>
                </a>
              )}
              <Chip className="capitalize">{s.mode} mode</Chip>
              <Chip>
                <Icon.Clock width={11} height={11} />
                {duration(s.started_at, s.finished_at)}
              </Chip>
              <span className="text-[12.5px] text-fog-500">{absoluteTime(s.created_at)}</span>
            </>
          )
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <ScanStepper older={neighbours.older?.id} newer={neighbours.newer?.id} />
            {inFlight ? (
              <Button variant="secondary" loading={cancelling} onClick={() => void cancelScan()}>
                Cancel scan
              </Button>
            ) : (
              succeeded && (
                <Button variant="secondary" loading={downloading} onClick={() => void downloadReport()}>
                  <Icon.Download width={16} height={16} />
                  PDF report
                </Button>
              )
            )}
          </div>
        }
      />

      {succeeded && (
        <PageTabs<Tab>
          ariaLabel="Scan views"
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "overview", label: "Overview" },
            { value: "findings", label: "Findings", count: open.length, alert: !!counts.critical },
            { value: "map", label: "Map", count: arch.data ? onMap : undefined },
          ]}
          right={
            <span className="flex items-center gap-3 text-[12.5px] text-fog-400">
              <span className="tabular-nums">
                Risk <strong className="text-fog-100">{s?.risk_score ?? 0}</strong>
              </span>
              {(["critical", "high", "medium", "low"] as const).map((sev) =>
                counts[sev] ? (
                  <button
                    key={sev}
                    onClick={() => showSeverity(sev)}
                    className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-ink-850 hover:text-fog-100"
                    title={`Show the ${sev} findings`}
                  >
                    <SevDot severity={sev} />
                    <span className="tabular-nums">{counts[sev]}</span>
                  </button>
                ) : null,
              )}
            </span>
          }
        />
      )}

      {(scan.error || downloadError || (s && s.status !== "succeeded")) && (
        <div className="space-y-6 px-5 py-6 sm:px-8">
          {scan.error && <ErrorNote>{scan.error}</ErrorNote>}
          {downloadError && <ErrorNote>{downloadError}</ErrorNote>}

          {s?.status === "failed" && (
            <Card className="border-[color-mix(in_srgb,var(--color-sev-critical)_30%,transparent)]">
              <div className="flex items-start gap-3 p-5">
                <Icon.Alert className="mt-0.5 shrink-0 text-[var(--color-sev-critical)]" />
                <div>
                  <p className="text-[14px] font-medium text-fog-100">Scan failed</p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-fog-400">
                    {s.error_message ?? "No error message was recorded."}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {s && !TERMINAL_STATUSES.has(s.status) && (
            <Card>
              <div className="flex items-center gap-3 p-5">
                <ScanStatusPill status={s.status} />
                <p className="text-[13.5px] text-fog-400">Findings show up here when the scan finishes.</p>
              </div>
            </Card>
          )}

          {s?.status === "cancelled" && (
            <Card>
              <div className="flex items-center gap-3 p-5">
                <ScanStatusPill status={s.status} />
                <p className="text-[13.5px] text-fog-400">Cancelled before it finished.</p>
              </div>
            </Card>
          )}
        </div>
      )}

      {succeeded && s && tab === "overview" && (
        <Overview
          score={s.risk_score}
          scanCounts={s}
          counts={counts}
          open={open}
          loading={allFindings.loading}
          summary={s.executive_summary}
          mode={s.mode}
          plan={s.fix_plan ?? null}
          hasMap={!!arch.data}
          onMap={onMap}
          componentNames={componentNames}
          onSeverity={showSeverity}
          onGroup={showGrouped}
          onFinding={showFinding}
          onMapTab={() => setTab("map")}
          scanId={scanId}
          others={siblings.data ?? []}
        />
      )}

      {succeeded && tab === "findings" && (
        <FindingsWorkbench
          findings={open}
          ruledOut={ruledOut}
          loading={allFindings.loading && !allFindings.data}
          error={allFindings.error}
          severity={severity}
          onSeverity={setSeverity}
          groupBy={groupBy}
          onGroupBy={setGroupBy}
          selectedId={openId || null}
          onSelect={(id) => setOpenId(id)}
          componentNames={componentNames}
          onDismiss={async (id, kind: DismissKind, reason) =>
            applyChange(await api.scans.dismiss(scanId, id, kind, reason))
          }
          onRestore={async (id) => applyChange(await api.scans.undismiss(scanId, id))}
          onShowOnMap={showOnMap}
          repoFullName={repo.data?.full_name ?? null}
          tracking={{
            members: members.data ?? [],
            meId: user?.id ?? null,
            onChange: async (id, patch) => {
              const changed = await api.scans.track(scanId, id, patch);
              allFindings.mutate((list) => (list ? list.map((f) => (f.id === id ? changed : f)) : list));
            },
          }}
          ai={
            canFix && githubApp.data
              ? {
                  app: githubApp.data,
                  fixes: fixes.data,
                  onFix: async (id) => {
                    try {
                      const started = await api.scans.requestFix(scanId, id);
                      fixes.mutate((list) => [started, ...(list ?? [])]);
                    } catch (e) {
                      // A teammate may have started one already: show theirs.
                      reloadFixes();
                      throw e;
                    }
                  },
                }
              : undefined
          }
          exportName={`vemirix-${(repo.data?.name ?? "scan").replace(/[^\w.-]+/g, "-")}-${shortSha(s?.commit_hash) ?? scanId.slice(0, 8)}`}
        />
      )}

      {succeeded && s && tab === "map" && (
        <ArchitectureMap
          arch={arch}
          findings={allFindings.data ?? []}
          repoFullName={repo.data?.full_name ?? null}
          commit={s.commit_hash}
          focus={mapFocus}
          onOpenFinding={showFinding}
        />
      )}
    </>
  );
}

/** The scan at a glance; every number and title opens what is behind it. */
function Overview({
  score,
  scanCounts,
  counts,
  open,
  loading,
  summary,
  mode,
  plan,
  hasMap,
  onMap,
  componentNames,
  onSeverity,
  onGroup,
  onFinding,
  onMapTab,
  scanId,
  others,
}: {
  scanId: string;
  others: ScanJobSummary[];
  score: number | null;
  scanCounts: Parameters<typeof RiskGauge>[0]["counts"];
  counts: Partial<Record<Severity, number>>;
  open: Finding[];
  loading: boolean;
  summary: Parameters<typeof ExecutiveSummaryCard>[0]["summary"];
  mode: Parameters<typeof ExecutiveSummaryCard>[0]["mode"];
  plan: Parameters<typeof FixPlanCard>[0]["plan"] | null;
  hasMap: boolean;
  onMap: number;
  componentNames: Record<string, string>;
  onSeverity: (s: Severity) => void;
  onGroup: (g: GroupBy) => void;
  onFinding: (id: string) => void;
  onMapTab: () => void;
}) {
  const sorted = useMemo(
    () => [...open].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.confidence - a.confidence),
    [open],
  );
  // What to fix first: the critical and high ones, or the worst few if none.
  const urgent = sorted.filter((f) => f.severity === "critical" || f.severity === "high");
  const first = (urgent.length ? urgent : sorted).slice(0, 6);

  const byType = useMemo(() => {
    const m = new Map<Category, { n: number; worst: Severity }>();
    for (const f of sorted) {
      const row = m.get(f.category);
      if (row) row.n++;
      else m.set(f.category, { n: 1, worst: f.severity });
    }
    return [...m.entries()];
  }, [sorted]);

  const hotFiles = useMemo(() => {
    const m = new Map<string, { n: number; worst: Severity }>();
    for (const f of sorted) {
      if (!f.file_path) continue;
      const row = m.get(f.file_path);
      if (row) row.n++;
      else m.set(f.file_path, { n: 1, worst: f.severity });
    }
    return [...m.entries()]
      .sort((a, b) => SEVERITY_ORDER[a[1].worst] - SEVERITY_ORDER[b[1].worst] || b[1].n - a[1].n)
      .slice(0, 5);
  }, [sorted]);

  const openByTitle = (title: string) => {
    const f = sorted.find((x) => x.title === title) ?? sorted.find((x) => title.includes(x.title) || x.title.includes(title));
    if (!f) return false;
    onFinding(f.id);
    return true;
  };

  return (
    <div className="grid grid-cols-1 gap-6 px-5 py-6 sm:px-8 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* ── left: the numbers ───────────────────────────── */}
      <div className="space-y-6">
        <Card className="p-5">
          <div className="flex justify-center">
            <RiskGauge score={score} counts={scanCounts} />
          </div>
          <div className="mt-5 border-t border-ink-800 pt-4">
            <SeverityBar counts={counts} showLegend={false} />
            <ul className="mt-3 space-y-0.5">
              {(["critical", "high", "medium", "low", "info"] as const).map((sev) => (
                <li key={sev}>
                  <button
                    onClick={() => onSeverity(sev)}
                    disabled={!counts[sev]}
                    className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] text-fog-300 transition-colors enabled:hover:bg-ink-850 enabled:hover:text-fog-100 disabled:opacity-40"
                  >
                    <SevDot severity={sev} />
                    <span className="flex-1 text-left capitalize">{sev}</span>
                    <span className="tabular-nums text-fog-100">{counts[sev] ?? 0}</span>
                    {!!counts[sev] && <Icon.ChevronRight width={13} height={13} className="text-ink-600" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        {byType.length > 0 && (
          <Card>
            <CardHeader title="By type" />
            <ul className="px-3 pb-3">
              {byType.map(([cat, row]) => (
                <li key={cat}>
                  <button
                    onClick={() => onGroup("type")}
                    className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] text-fog-300 transition-colors hover:bg-ink-850 hover:text-fog-100"
                  >
                    <SevDot severity={row.worst} />
                    <span className="flex-1 text-left">{CATEGORY_LABELS[cat]}</span>
                    <span className="tabular-nums text-fog-100">{row.n}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {hotFiles.length > 0 && (
          <Card>
            <CardHeader title="Where they are" />
            <ul className="px-3 pb-3">
              {hotFiles.map(([path, row]) => (
                <li key={path}>
                  <button
                    onClick={() => onGroup("file")}
                    className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-[12.5px] text-fog-300 transition-colors hover:bg-ink-850 hover:text-fog-100"
                    title={path}
                  >
                    <SevDot severity={row.worst} />
                    <span className="min-w-0 flex-1 truncate text-left font-mono text-[11.5px]" dir="rtl">
                      {path}
                    </span>
                    <span className="tabular-nums text-fog-100">{row.n}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {/* ── right: what to do ───────────────────────────── */}
      <div className="min-w-0 space-y-6">
        <ScanChangesCard scanId={scanId} others={others} onFinding={onFinding} />
        <Card>
          <CardHeader
            title={urgent.length ? "Fix these first" : "Worth a look"}
            subtitle={
              urgent.length
                ? `${urgent.length} critical or high finding${urgent.length === 1 ? "" : "s"}. Click one to read it and act on it.`
                : "Nothing critical or high. These are the worst of the rest."
            }
          />
          {loading && !open.length ? (
            <p className="px-5 pb-5 text-[13px] text-fog-500">Loading…</p>
          ) : first.length === 0 ? (
            <p className="flex items-center gap-2 px-5 pb-5 text-[13px] text-[var(--color-sev-pass)]">
              <Icon.ShieldCheck width={15} height={15} />
              No open findings.
            </p>
          ) : (
            <ul className="border-t border-ink-850">
              {first.map((f) => (
                <li key={f.id}>
                  <button
                    onClick={() => onFinding(f.id)}
                    className="flex w-full items-start gap-3 border-b border-ink-850/70 px-5 py-3 text-left transition-colors hover:bg-ink-850/70"
                  >
                    <SevDot severity={f.severity} className="mt-1.5" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium leading-snug text-fog-100">{f.title}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-fog-500">
                        {f.file_path && (
                          <span className="font-mono text-[11.5px]">
                            {f.file_path}
                            {f.line_start ? `:${f.line_start}` : ""}
                          </span>
                        )}
                        {f.arch_node_id && componentNames[f.arch_node_id] && (
                          <span>in {componentNames[f.arch_node_id]}</span>
                        )}
                      </span>
                    </span>
                    <Icon.ChevronRight width={15} height={15} className="mt-1 shrink-0 text-ink-600" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {open.length > first.length && (
            <button
              onClick={() => onGroup("severity")}
              className="w-full px-5 py-3 text-left text-[13px] font-medium text-iris-300 hover:text-iris-200"
            >
              See all {open.length} findings
            </button>
          )}
        </Card>

        <ExecutiveSummaryCard summary={summary} mode={mode} />

        {plan && <FixPlanCard plan={plan} onOpenFinding={openByTitle} />}

        {hasMap && (
          <Card>
            <button
              onClick={onMapTab}
              className={cx(
                "flex w-full items-center gap-4 p-5 text-left transition-colors hover:bg-ink-850/50",
              )}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-ink-750 bg-ink-850 text-iris-300">
                <Icon.Repo width={18} height={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-fog-100">Architecture map</span>
                <span className="block text-[12.5px] text-fog-500">
                  How the code fits together. {onMap} finding{onMap === 1 ? " is" : "s are"} pinned on the
                  component they live in.
                </span>
              </span>
              <Icon.ChevronRight width={16} height={16} className="shrink-0 text-ink-600" />
            </button>
          </Card>
        )}
      </div>
    </div>
  );
}

/** Step to the previous or next scan of the same repository. */
function ScanStepper({ older, newer }: { older?: string; newer?: string }) {
  if (!older && !newer) return null;
  const base =
    "inline-flex h-10 items-center gap-1.5 border border-ink-700 bg-ink-850 px-3 text-[13px] text-fog-200 transition-colors";
  const on = "hover:border-ink-600 hover:text-fog-100";
  const off = "cursor-not-allowed opacity-40";
  return (
    <nav aria-label="Other scans of this repository" className="flex">
      {older ? (
        <Link href={`/app/scans/${older}`} className={`${base} ${on} rounded-l-lg`}>
          <Icon.ChevronLeft width={15} height={15} />
          Older scan
        </Link>
      ) : (
        <span aria-disabled="true" className={`${base} ${off} rounded-l-lg`}>
          <Icon.ChevronLeft width={15} height={15} />
          Older scan
        </span>
      )}
      {newer ? (
        <Link href={`/app/scans/${newer}`} className={`${base} ${on} -ml-px rounded-r-lg`}>
          Newer scan
          <Icon.ChevronRight width={15} height={15} />
        </Link>
      ) : (
        <span aria-disabled="true" className={`${base} ${off} -ml-px rounded-r-lg`}>
          Newer scan
          <Icon.ChevronRight width={15} height={15} />
        </span>
      )}
    </nav>
  );
}
