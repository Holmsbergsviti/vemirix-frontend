"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { RiskGauge } from "@/components/app/risk-gauge";
import { ScanStatusPill, SeverityBar } from "@/components/app/bits";
import { FindingDrawer } from "@/components/app/finding-drawer";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  EmptyState,
  ErrorNote,
  SearchInput,
  Segmented,
  SeverityChip,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { DEMO_MODE } from "@/lib/api/config";
import { demoExecutiveSummary } from "@/lib/api/mock";
import { absoluteTime, cx, duration, relativeTime, shortSha } from "@/lib/format";
import { CATEGORY_LABELS, SEVERITY_ORDER, confidenceBand } from "@/lib/severity";
import { TERMINAL_STATUSES, type Category, type Finding, type Severity } from "@/lib/api/types";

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
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const scan = useAsync(() => api.scans.get(scanId), [scanId]);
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

  // Closing a filter must not leave the drawer pointing at a row that is gone.
  useEffect(() => {
    setOpenIndex(null);
  }, [severity, category, query, sort, showRuledOut]);

  const navigate = useCallback(
    (delta: 1 | -1) => {
      setOpenIndex((i) => {
        if (i === null) return null;
        const next = i + delta;
        if (next < 0 || next >= visible.length) return i;
        return next;
      });
    },
    [visible.length],
  );

  async function downloadReport() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const url = await api.scans.reportUrl(scanId);
      window.open(url, "_blank", "noopener");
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
          { href: "/app", label: "Overview" },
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
          s?.status === "succeeded" && (
            <Button
              variant="secondary"
              loading={downloading}
              onClick={() => void downloadReport()}
            >
              <Icon.Download width={16} height={16} />
              PDF report
            </Button>
          )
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
                Findings appear here once the scan succeeds.{" "}
                <Link
                  href={`/app/repos/${s.repo_id}`}
                  className="text-iris-300 hover:text-iris-200"
                >
                  Watch progress
                </Link>
              </p>
            </div>
          </Card>
        )}

        {s?.status === "cancelled" && (
          <Card>
            <div className="flex items-center gap-3 p-5">
              <ScanStatusPill status={s.status} />
              <p className="text-[13.5px] text-fog-400">
                This scan was cancelled before it produced findings.
              </p>
            </div>
          </Card>
        )}

        {s?.status === "succeeded" && (
          <>
            {/* Summary row */}
            <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
              <Card className="flex flex-col items-center p-6">
                <RiskGauge score={s.risk_score} />
                <div className="mt-5 w-full border-t border-ink-800 pt-5">
                  <SeverityBar counts={counts} />
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Executive summary"
                  subtitle="Generated by the reasoning layer, grounded in the findings below"
                  action={
                    <Chip tone="iris">
                      <Icon.Sparkles width={11} height={11} />
                      AI
                    </Chip>
                  }
                />
                <div className="p-5">
                  {DEMO_MODE ? (
                    <div className="space-y-3 break-words text-[14px] leading-relaxed text-fog-300">
                      {demoExecutiveSummary.split("\n\n").map((para, i) => (
                        <p key={i} dangerouslySetInnerHTML={{ __html: mdInline(para) }} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-[13.5px] leading-relaxed text-fog-400">
                      No summary is stored for this scan. The reasoning layer runs
                      only when a provider key is configured on the backend —
                      everything else on this page works without it.
                    </p>
                  )}
                </div>
              </Card>
            </div>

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
                    {ruledOut.length} {ruledOut.length === 1 ? "finding was" : "findings were"} left
                    out of the score after a second look.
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
                        ? "A clean scan is a legitimate result — though it is evidence of absence only for the rules that ran."
                        : undefined
                    }
                  />
                </div>
              ) : (
                <ul className="divide-y divide-ink-850">
                  {visible.map((f, i) => (
                    <FindingRow
                      key={f.id}
                      finding={f}
                      active={openIndex === i}
                      onOpen={() => setOpenIndex(i)}
                    />
                  ))}
                </ul>
              )}
            </Card>

            <p className="text-[12.5px] leading-relaxed text-fog-500">
              Scanned {relativeTime(s.finished_at)} · findings are deduplicated by
              fingerprint, so an issue reported by two scanners appears once.
            </p>
          </>
        )}
      </div>

      {openIndex !== null && visible[openIndex] && (
        <FindingDrawer
          finding={visible[openIndex]}
          position={{ index: openIndex, total: visible.length }}
          onClose={() => setOpenIndex(null)}
          onNavigate={navigate}
        />
      )}
    </>
  );
}

function FindingRow({
  finding,
  active,
  onOpen,
}: {
  finding: Finding;
  active: boolean;
  onOpen: () => void;
}) {
  const location = finding.file_path
    ? `${finding.file_path}${finding.line_start ? `:${finding.line_start}` : ""}`
    : "—";

  return (
    <li>
      <button
        onClick={onOpen}
        className={cx(
          "flex w-full items-start gap-3.5 px-5 py-3.5 text-left transition-colors",
          active ? "bg-ink-850" : "hover:bg-ink-850/60",
          finding.suppressed && "opacity-60",
        )}
      >
        <SeverityChip severity={finding.severity} className="mt-0.5 shrink-0" />

        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium leading-snug text-fog-100">
            {finding.title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11.5px] text-fog-500">
            <span className="truncate">{location}</span>
            {finding.cve_id && (
              <span className="text-[var(--color-sev-low)]">{finding.cve_id}</span>
            )}
            {finding.commit_sha && (
              <span title="Removed from the code, still in git history">
                history @ {finding.commit_sha.slice(0, 7)}
              </span>
            )}
            {finding.agent_reported && (
              <span className="text-iris-300" title="No scanner reported this; the AI triage agent found it">
                found by AI
              </span>
            )}
          </p>
        </div>

        <div className="hidden shrink-0 items-center gap-5 pt-0.5 sm:flex">
          {finding.agent_verdict && (
            <Chip tone="iris" className="capitalize">
              {finding.agent_verdict.replace(/_/g, " ")}
            </Chip>
          )}
          <span className="w-24 text-right text-[12px] text-fog-500">
            {CATEGORY_LABELS[finding.category]}
          </span>
          <span className="w-16 text-right text-[12px] text-fog-400">
            {confidenceBand(finding.confidence)}
          </span>
          <Icon.ChevronRight width={15} height={15} className="text-ink-600" />
        </div>
      </button>
    </li>
  );
}

/**
 * The executive summary arrives as light markdown from the backend.
 * Only bold, code and emphasis are supported, and the input is escaped first —
 * this text originates from a model reasoning over repository content, which is
 * attacker-influenced, so it is never trusted as markup.
 */
function mdInline(src: string): string {
  const escaped = src
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped
    .replace(/`([^`]+)`/g, '<code class="font-mono text-[13px] text-fog-100">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-medium text-fog-100">$1</strong>');
}
