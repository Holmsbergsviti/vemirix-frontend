"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { SevDot } from "@/components/app/findings-workbench";
import { WorkflowBadge } from "@/components/app/finding-workflow";
import { WORKFLOW_FILTERS, matchesWorkflow, type WorkflowFilter } from "@/lib/finding-status";
import { EmptyState, ErrorNote, SearchInput, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { cx } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/severity";
import { downloadText, findingsToCsv, locationOf } from "@/lib/finding-export";
import { CATEGORIES, type Category, type Severity } from "@/lib/api/types";
import {
  countBy,
  EMPTY_FILTER,
  filterInbox,
  sortInbox,
  type InboxFilter,
  type InboxItem,
} from "@/lib/workspace-findings";

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];
const PAGE = 100;

/** Every open finding of every repository's latest scan, worst first. */
export default function FindingsInboxPage() {
  const { workspace, user } = useSession();
  const meId = user?.id ?? null;
  const [workflow, setWorkflow] = useState<WorkflowFilter>("all");
  const wsId = workspace?.id;
  const [filter, setFilter] = useState<InboxFilter>(EMPTY_FILTER);
  const [shown, setShown] = useState(PAGE);

  const data = useAsync(
    async () => {
      const repos = await api.repos.list(wsId!);
      const failed: string[] = [];
      const groups = await Promise.all(
        repos.map(async (r): Promise<InboxItem[]> => {
          if (!r.latest_scan) return [];
          try {
            const list = await api.scans.findings(r.latest_scan.id);
            return list.map((finding) => ({
              finding, repoId: r.id, repoName: r.full_name, scanId: r.latest_scan!.id,
            }));
          } catch {
            failed.push(r.full_name);
            return [];
          }
        }),
      );
      return { items: groups.flat(), repos, failed };
    },
    [wsId],
    { enabled: !!wsId },
  );

  const all = useMemo(() => data.data?.items ?? [], [data.data]);
  const sevCounts = useMemo(() => countBy(all, (i) => i.finding.severity), [all]);
  const catCounts = useMemo(() => countBy(all, (i) => i.finding.category), [all]);
  const visible = useMemo(
    () => sortInbox(filterInbox(all, filter).filter((i) => matchesWorkflow(i.finding, workflow, meId))),
    [all, filter, workflow, meId],
  );
  const mineCount = useMemo(() => all.filter((i) => matchesWorkflow(i.finding, "mine", meId)).length, [all, meId]);
  const set = (patch: Partial<InboxFilter>) => {
    setFilter((f) => ({ ...f, ...patch }));
    setShown(PAGE);
  };
  const toggleSeverity = (s: Severity) =>
    set({ severities: filter.severities.includes(s) ? filter.severities.filter((x) => x !== s) : [...filter.severities, s] });
  const reposWithFindings = (data.data?.repos ?? []).filter((r) => all.some((i) => i.repoId === r.id));

  return (
    <>
      <PageHeader title="Findings" />
      <div className="space-y-4 px-5 py-6 sm:px-8">
        {data.error && <ErrorNote>{data.error}</ErrorNote>}
        {!!data.data?.failed.length && (
          <ErrorNote>Could not load findings for {data.data.failed.join(", ")}.</ErrorNote>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={filter.query}
            onChange={(query) => set({ query })}
            placeholder="Title, repository, path or CVE"
            className="w-full max-w-xs"
          />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Severity">
            {SEVERITIES.filter((s) => sevCounts[s]).map((s) => {
              const on = filter.severities.includes(s);
              return (
                <button
                  key={s}
                  onClick={() => toggleSeverity(s)}
                  aria-pressed={on}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12.5px] capitalize transition-colors",
                    on ? "border-iris-500/60 bg-iris-500/10 text-fog-100" : "border-ink-700 text-fog-400 hover:text-fog-200",
                  )}
                >
                  <SevDot severity={s} />
                  {s}
                  <span className="tabular-nums text-fog-500">{sevCounts[s]}</span>
                </button>
              );
            })}
          </div>
          <select
            value={filter.category}
            onChange={(e) => set({ category: e.target.value as Category | "all" })}
            aria-label="Type"
            className="h-8 rounded-lg border border-ink-700 bg-ink-850 px-2 text-[12.5px] text-fog-200 focus:border-iris-500 focus:outline-none"
          >
            <option value="all">All types</option>
            {CATEGORIES.filter((c) => catCounts[c]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]} ({catCounts[c]})
              </option>
            ))}
          </select>
          <select
            value={filter.repoId}
            onChange={(e) => set({ repoId: e.target.value })}
            aria-label="Repository"
            className="h-8 max-w-[14rem] rounded-lg border border-ink-700 bg-ink-850 px-2 text-[12.5px] text-fog-200 focus:border-iris-500 focus:outline-none"
          >
            <option value="all">All repositories</option>
            {reposWithFindings.map((r) => (
              <option key={r.id} value={r.id}>
                {r.full_name}
              </option>
            ))}
          </select>
          <select
            value={workflow}
            onChange={(e) => {
              setWorkflow(e.target.value as WorkflowFilter);
              setShown(PAGE);
            }}
            aria-label="Owner or status"
            className="h-8 rounded-lg border border-ink-700 bg-ink-850 px-2 text-[12.5px] text-fog-200 focus:border-iris-500 focus:outline-none"
          >
            {WORKFLOW_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
                {o.value === "mine" && mineCount ? ` (${mineCount})` : ""}
              </option>
            ))}
          </select>
          <div className="ml-auto flex items-center gap-3 text-[12.5px] text-fog-500">
            <span className="tabular-nums">
              {visible.length} of {all.length}
            </span>
            {visible.length > 0 && (
              <button
                onClick={() =>
                  downloadText("vemirix-findings.csv", findingsToCsv(visible.map((i) => i.finding)), "text/csv;charset=utf-8")
                }
                className="inline-flex items-center gap-1 text-fog-400 hover:text-fog-200"
              >
                <Icon.Download width={13} height={13} />
                CSV
              </button>
            )}
          </div>
        </div>

        {data.loading && !data.data ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Icon.ShieldCheck />}
            title={all.length ? "Nothing matches those filters" : "No open findings"}
            body={all.length ? undefined : "Scan a repository and what it finds will collect here."}
          />
        ) : (
          <>
            <ul className="divide-y divide-ink-850 overflow-hidden rounded-[var(--radius-card)] border border-ink-750 bg-ink-900/70">
              {visible.slice(0, shown).map(({ finding: f, repoName, scanId }) => (
                <li key={`${scanId}-${f.id}`}>
                  <Link
                    href={`/app/scans/${scanId}?tab=findings&f=${encodeURIComponent(f.id)}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-ink-850/70"
                  >
                    <SevDot severity={f.severity} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-fog-100">{f.title}</span>
                      <span className="mt-0.5 block truncate font-mono text-[11.5px] text-fog-500">
                        {locationOf(f) ?? CATEGORY_LABELS[f.category]}
                      </span>
                    </span>
                    <span className="text-[11.5px]">
                      <WorkflowBadge finding={f} />
                    </span>
                    <span className="hidden shrink-0 text-[11.5px] text-fog-500 sm:inline">
                      {CATEGORY_LABELS[f.category]}
                    </span>
                    <span className="hidden max-w-[11rem] shrink-0 truncate text-[12px] text-fog-400 md:inline">
                      {repoName}
                    </span>
                    <Icon.ChevronRight width={15} height={15} className="shrink-0 text-ink-600" />
                  </Link>
                </li>
              ))}
            </ul>
            {visible.length > shown && (
              <button
                onClick={() => setShown((n) => n + PAGE)}
                className="mx-auto block rounded-lg border border-ink-700 px-4 py-2 text-[13px] text-fog-300 hover:text-fog-100"
              >
                Show {Math.min(PAGE, visible.length - shown)} more
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
