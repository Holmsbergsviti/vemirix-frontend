"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { RiskGauge } from "@/components/app/risk-gauge";
import { ScanStatusPill, SeverityBar } from "@/components/app/bits";
import { FindingDrawer } from "@/components/app/finding-drawer";
import { FindingRow } from "@/components/app/finding-row";
import { ArchitectureMap } from "@/components/app/architecture-map";
import { ExecutiveSummaryCard, FixPlanCard } from "@/components/app/ai-summary";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  EmptyState,
  ErrorNote,
  SearchInput,
  Segmented,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { absoluteTime, duration, shortSha } from "@/lib/format";
import { CATEGORY_LABELS, SEVERITY_ORDER } from "@/lib/severity";
import {
  TERMINAL_STATUSES,
  type Category,
  type DismissKind,
  type FindingChange,
  type Severity,
} from "@/lib/api/types";

type SeverityFilter = Severity | "all";
type SortKey = "severity" | "confidence" | "file";

export default function ScanDetailPage() {
  const { scanId } = useParams<{ scanId: string }>();
  const { workspace } = useSession();

  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [category, setCategory] = useState<Category | "all">("all");
  const [sort, setSort] = useState<SortKey>("severity");
  const [query, setQuery] = useState("");
  const [showRuledOut, setShowRuledOut] = useState(false);
  // By id, not position: a dismissal re-sorts the list under the open drawer.
  const [openId, setOpenId] = useState<string | null>(null);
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
  // Fetched with the suppressed ones, so what AI triage ruled out is one
  // click away rather than silently gone. Everything else counts only the rest.
  const allFindings = useAsync(
    () => api.scans.findings(scanId, { includeSuppressed: true }),
    [scanId, scan.data?.status],
    { enabled: scan.data?.status === "succeeded" },
  );
  const findings = useMemo(
    () => ({
      ...allFindings,
      data: allFindings.data?.filter((f) => !f.suppressed),
    }),
    [allFindings],
  );
  const ruledOut = useMemo(
    () => (allFindings.data ?? []).filter((f) => f.suppressed),
    [allFindings.data],
  );

  const repo = useAsync(
    () => api.repos.get(workspace!.id, scan.data!.repo_id),
    [workspace?.id, scan.data?.repo_id],
    { enabled: !!workspace?.id && !!scan.data?.repo_id },
  );

  // The repository's other scans, for Older / Newer buttons.
  const siblings = useAsync(
    () => api.repos.scans(workspace!.id, scan.data!.repo_id),
    [workspace?.id, scan.data?.repo_id],
    { enabled: !!workspace?.id && !!scan.data?.repo_id },
  );
  const neighbours = useMemo(() => {
    const list = [...(siblings.data ?? [])].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
    const i = list.findIndex((x) => x.id === scanId);
    return {
      newer: i > 0 ? list[i - 1] : null,
      older: i >= 0 && i < list.length - 1 ? list[i + 1] : null,
    };
  }, [siblings.data, scanId]);

  const counts = useMemo(() => {
    const c: Partial<Record<Severity, number>> = {};
    for (const f of findings.data ?? []) {
      c[f.severity] = (c[f.severity] ?? 0) + 1;
    }
    return c;
  }, [findings.data]);

  const categoryCounts = useMemo(() => {
    const c = new Map<Category, number>();
    for (const f of findings.data ?? []) c.set(f.category, (c.get(f.category) ?? 0) + 1);
    return c;
  }, [findings.data]);

  const visible = useMemo(() => {
    let list = [...(findings.data ?? []), ...(showRuledOut ? ruledOut : [])];

    if (severity !== "all") list = list.filter((f) => f.severity === severity);
    if (category !== "all") list = list.filter((f) => f.category === category);

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          (f.file_path ?? "").toLowerCase().includes(q) ||
          (f.cve_id ?? "").toLowerCase().includes(q),
      );
    }

    list.sort((a, b) => {
      if (sort === "confidence") return b.confidence - a.confidence;
      if (sort === "file")
        return (a.file_path ?? "").localeCompare(b.file_path ?? "");
      return (
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
        b.confidence - a.confidence
      );
    });

    // Ruled-out findings sit below everything that counts, whatever the sort.
    list.sort((a, b) => Number(!!a.suppressed) - Number(!!b.suppressed));

    return list;
  }, [findings.data, ruledOut, showRuledOut, severity, category, query, sort]);

  // A filter that hides the open finding closes the drawer: it is derived.
  const openIndex = openId === null ? -1 : visible.findIndex((f) => f.id === openId);

  const navigate = useCallback(
    (delta: 1 | -1) => {
      setOpenId((id) => {
        const i = visible.findIndex((f) => f.id === id);
        if (i < 0) return id;
        return visible[i + delta]?.id ?? id;
      });
    },
    [visible],
  );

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

  const dismissOpen = useCallback(
    async (kind: DismissKind, reason: string) => {
      if (!openId) return;
      applyChange(await api.scans.dismiss(scanId, openId, kind, reason));
      // Keep it on screen, now under "left out", so it can be undone.
      setShowRuledOut(true);
    },
    [openId, scanId, applyChange],
  );

  const restoreOpen = useCallback(async () => {
    if (!openId) return;
    applyChange(await api.scans.undismiss(scanId, openId));
  }, [openId, scanId, applyChange]);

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
        e instanceof Error
          ? e.message
          : "Report download failed. Try again, or re-run the scan.",
      );
    } finally {
      setDownloading(false);
    }
  }

  const s = scan.data;

  return (
    <>
      <PageHeader
        breadcrumb={[
          { href: "/app/repos", label: "Repositories" },
          ...(repo.data
            ? [{ href: `/app/repos/${repo.data.id}`, label: repo.data.full_name }]
            : []),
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
              <Chip className="capitalize">{s.mode} mode</Chip>
              <Chip>
                <Icon.Clock width={11} height={11} />
                {duration(s.started_at, s.finished_at)}
              </Chip>
              <span className="text-[12.5px] text-fog-500">
                {absoluteTime(s.created_at)}
              </span>
            </>
          )
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
          <ScanStepper older={neighbours.older?.id} newer={neighbours.newer?.id} />
          {inFlight ? (
            <Button
              variant="secondary"
              loading={cancelling}
              onClick={() => void cancelScan()}
            >
              Cancel scan
            </Button>
          ) : (
          s?.status === "succeeded" && (
            <Button
              variant="secondary"
              loading={downloading}
              onClick={() => void downloadReport()}
            >
              <Icon.Download width={16} height={16} />
              PDF report
            </Button>
          ))}
          </div>
        }
      />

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
              <p className="text-[13.5px] text-fog-400">
                Findings show up here when the scan finishes.
              </p>
            </div>
          </Card>
        )}

        {s?.status === "cancelled" && (
          <Card>
            <div className="flex items-center gap-3 p-5">
              <ScanStatusPill status={s.status} />
              <p className="text-[13.5px] text-fog-400">
                Cancelled before it finished.
              </p>
            </div>
          </Card>
        )}

        {s?.status === "succeeded" && (
          <>
            {/* Summary row */}
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
              <Card className="flex flex-col items-center p-6">
                <RiskGauge score={s.risk_score} counts={s} />
                <div className="mt-5 w-full border-t border-ink-800 pt-5">
                  <SeverityBar counts={counts} />
                </div>
              </Card>

              <ExecutiveSummaryCard summary={s.executive_summary} mode={s.mode} />
            </div>

            {/* The map of the code, with every finding pinned where it lives. */}
            <ArchitectureMap
              scanId={scanId}
              findings={allFindings.data ?? []}
              repoFullName={repo.data?.full_name ?? null}
              commit={s.commit_hash}
              focus={mapFocus}
              onOpenFinding={(id) => {
                // The drawer steps through the filtered list, so clear the
                // filters that could hide the finding picked on the map.
                setSeverity("all");
                setCategory("all");
                setQuery("");
                setShowRuledOut(false);
                setOpenId(id);
              }}
            />

            {s.fix_plan && <FixPlanCard plan={s.fix_plan} />}

            {/* Findings */}
            <Card>
              <CardHeader
                title="Findings"
                subtitle={`${visible.length} shown of ${(findings.data?.length ?? 0) + (showRuledOut ? ruledOut.length : 0)}`}
              />

              <div className="flex flex-wrap items-center gap-3 border-b border-ink-850 px-5 py-3.5">
                {/* Six options do not fit a phone; let this one row scroll
                    rather than wrap into an unreadable stack. */}
                <div className="thin-scroll -mx-1 max-w-full overflow-x-auto px-1 py-0.5">
                <Segmented<SeverityFilter>
                  ariaLabel="Filter by severity"
                  value={severity}
                  onChange={setSeverity}
                  options={[
                    { value: "all", label: "All", count: findings.data?.length ?? 0 },
                    { value: "critical", label: "Critical", count: counts.critical ?? 0 },
                    { value: "high", label: "High", count: counts.high ?? 0 },
                    { value: "medium", label: "Medium", count: counts.medium ?? 0 },
                    { value: "low", label: "Low", count: counts.low ?? 0 },
                    { value: "info", label: "Info", count: counts.info ?? 0 },
                  ]}
                />
                </div>

                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category | "all")}
                  aria-label="Filter by category"
                  className="h-8 rounded-lg border border-ink-750 bg-ink-850 px-2.5 text-[12.5px] text-fog-200 focus:border-iris-500 focus:outline-none"
                >
                  <option value="all">All categories</option>
                  {[...categoryCounts.entries()].map(([c, n]) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]} ({n})
                    </option>
                  ))}
                </select>

                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sort findings"
                  className="h-8 rounded-lg border border-ink-750 bg-ink-850 px-2.5 text-[12.5px] text-fog-200 focus:border-iris-500 focus:outline-none"
                >
                  <option value="severity">Sort: severity</option>
                  <option value="confidence">Sort: confidence</option>
                  <option value="file">Sort: file path</option>
                </select>

                <SearchInput
                  value={query}
                  onChange={setQuery}
                  placeholder="Filter by title, path or CVE"
                  className="ml-auto w-full max-w-[260px]"
                />
              </div>

              {ruledOut.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-ink-850 px-5 py-2.5 text-[12.5px] text-fog-400">
                  <Icon.Sparkles width={13} height={13} className="text-iris-400" />
                  <span>
                    {ruledOut.length} left out of the score (dismissed or ruled out by AI).
                  </span>
                  <button
                    onClick={() => setShowRuledOut((v) => !v)}
                    aria-pressed={showRuledOut}
                    className="font-medium text-iris-300 hover:text-iris-200"
                  >
                    {showRuledOut ? "Hide them" : "Show them"}
                  </button>
                </div>
              )}

              {findings.loading ? (
                <div className="space-y-2 p-5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-14" />
                  ))}
                </div>
              ) : findings.error ? (
                <div className="p-5">
                  <ErrorNote>{findings.error}</ErrorNote>
                </div>
              ) : visible.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={<Icon.ShieldCheck />}
                    title={
                      (findings.data?.length ?? 0) === 0
                        ? "No findings in this scan"
                        : "Nothing matches these filters"
                    }
                    body={
                      (findings.data?.length ?? 0) === 0
                        ? "Nothing found by the checks that ran."
                        : undefined
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-ink-850">
                  {visible.map((f) => (
                    <FindingRow
                      key={f.id}
                      finding={f}
                      active={openId === f.id}
                      onOpen={() => setOpenId(f.id)}
                    />
                  ))}
                </ul>
              )}
            </Card>

          </>
        )}
      </div>

      {openIndex >= 0 && (
        <FindingDrawer
          finding={visible[openIndex]}
          position={{ index: openIndex, total: visible.length }}
          onClose={() => setOpenId(null)}
          onNavigate={navigate}
          onDismiss={dismissOpen}
          onRestore={restoreOpen}
          onShowOnMap={
            visible[openIndex].arch_node_id
              ? () => {
                  const node = visible[openIndex].arch_node_id as string;
                  setOpenId(null);
                  setMapFocus((f) => ({ node, n: (f?.n ?? 0) + 1 }));
                }
              : undefined
          }
        />
      )}
    </>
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
