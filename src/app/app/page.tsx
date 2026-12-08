"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PageHeader } from "@/components/app/shell";
import { StatTile, ScanStatusPill, SeverityBar } from "@/components/app/bits";
import { RiskBar } from "@/components/app/risk-gauge";
import { RiskTrendCard } from "@/components/app/risk-trend";
import {
  ButtonLink,
  Card,
  CardHeader,
  EmptyState,
  ErrorNote,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { relativeTime, shortSha } from "@/lib/format";
import type { ScanHistoryEntry } from "@/lib/api/types";

export default function OverviewPage() {
  const { workspace } = useSession();
  const wsId = workspace?.id;

  const repos = useAsync(() => api.repos.list(wsId!), [wsId], {
    enabled: !!wsId,
  });

  /**
   * Scan history for every repository in the workspace.
   *
   * `RepoOut` carries no last-scan fields, so "when was this last scanned and
   * how did it score" has to come from the history endpoint — one request per
   * repository. Fine at this scale; the fix when it stops being fine is a
   * `last_scan` embed on `RepoOut` rather than more requests from here.
   *
   * The history rows also omit `repo_id`, so it is attached client-side from
   * the repository each list was fetched for.
   */
  const history = useAsync(
    async (): Promise<ScanHistoryEntry[]> => {
      if (!wsId || !repos.data) return [];
      const lists = await Promise.all(
        repos.data.map(async (r) => {
          try {
            const scans = await api.repos.scans(wsId, r.id);
            return scans.map((s) => ({ ...s, repo_id: r.id }));
          } catch {
            return [];
          }
        }),
      );
      return lists
        .flat()
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
    },
    [wsId, repos.data],
    { enabled: !!wsId && !!repos.data },
  );

  /** The most recent succeeded scan per repository. */
  const latestByRepo = useMemo(() => {
    const map = new Map<string, ScanHistoryEntry>();
    for (const s of history.data ?? []) {
      if (s.status === "succeeded" && !map.has(s.repo_id)) map.set(s.repo_id, s);
    }
    return map;
  }, [history.data]);

  const stats = useMemo(() => {
    const list = repos.data ?? [];
    const latest = [...latestByRepo.values()];
    const scores = latest
      .map((s) => s.risk_score)
      .filter((n): n is number => n !== null);

    return {
      repoCount: list.length,
      unscanned: list.length - latestByRepo.size,
      highestRisk: scores.length ? Math.max(...scores) : null,
      criticals: latest.reduce((n, s) => n + s.critical_count, 0),
      highs: latest.reduce((n, s) => n + s.high_count, 0),
      mediums: latest.reduce((n, s) => n + s.medium_count, 0),
      lows: latest.reduce((n, s) => n + s.low_count, 0),
      findings: latest.reduce((n, s) => n + s.findings_count, 0),
    };
  }, [repos.data, latestByRepo]);

  const repoName = (id: string) =>
    repos.data?.find((r) => r.id === id)?.full_name ?? id;

  const loading = repos.loading || history.loading;

  return (
    <>
      <PageHeader
        title={`${workspace?.name ?? "Workspace"} overview`}
        description="Current exposure across every repository in this workspace, based on each one's most recent succeeded scan."
        action={
          <ButtonLink href="/app/repos">
            <Icon.Plus width={16} height={16} />
            Connect a repository
          </ButtonLink>
        }
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        {repos.error && <ErrorNote>{repos.error}</ErrorNote>}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[118px]" />
            ))
          ) : (
            <>
              <StatTile
                label="Repositories"
                value={stats.repoCount}
                hint={
                  stats.unscanned > 0
                    ? `${stats.unscanned} never scanned`
                    : "all scanned at least once"
                }
                href="/app/repos"
              />
              <StatTile
                label="Highest risk score"
                value={stats.highestRisk ?? "—"}
                hint="worst repository in this workspace"
              />
              <StatTile
                label="Open critical"
                value={stats.criticals}
                tone={stats.criticals > 0 ? "critical" : "pass"}
                hint={
                  stats.criticals > 0
                    ? "act on these today"
                    : "nothing critical outstanding"
                }
              />
              <StatTile
                label="Total findings"
                value={stats.findings}
                hint={`${stats.highs} high severity`}
              />
            </>
          )}
        </div>

        <RiskTrendCard workspaceId={wsId} />

        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          {/* Repositories by risk */}
          <Card>
            <CardHeader
              title="Repositories by risk"
              subtitle="Most recent succeeded scan for each"
              action={
                <Link
                  href="/app/repos"
                  className="text-[12.5px] text-iris-300 transition-colors hover:text-iris-200"
                >
                  View all
                </Link>
              }
            />
            {loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : (repos.data?.length ?? 0) === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Icon.Repo />}
                  title="No repositories connected"
                  body="Attach a GitHub repository to run your first scan."
                  action={
                    <ButtonLink href="/app/repos" size="sm">
                      Connect a repository
                    </ButtonLink>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-ink-850">
                {[...(repos.data ?? [])]
                  .sort(
                    (a, b) =>
                      (latestByRepo.get(b.id)?.risk_score ?? -1) -
                      (latestByRepo.get(a.id)?.risk_score ?? -1),
                  )
                  .map((r) => {
                    const latest = latestByRepo.get(r.id);
                    return (
                      <li key={r.id}>
                        <Link
                          href={`/app/repos/${r.id}`}
                          className="flex items-center gap-4 px-5 py-3 transition-colors hover:bg-ink-850/60"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-medium text-fog-100">
                              {r.full_name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-2 text-[11.5px] text-fog-500">
                              {r.is_private && <Icon.Lock width={11} height={11} />}
                              {r.default_branch}
                              <span className="text-ink-600">·</span>
                              scanned {relativeTime(latest?.created_at)}
                            </p>
                          </div>
                          <RiskBar score={latest?.risk_score ?? null} counts={latest} />
                          <Icon.ChevronRight
                            width={15}
                            height={15}
                            className="shrink-0 text-ink-600"
                          />
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            )}
          </Card>

          {/* Recent scans */}
          <Card>
            <CardHeader title="Recent scans" subtitle="Across this workspace" />
            {loading ? (
              <div className="space-y-3 p-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-9" />
                ))}
              </div>
            ) : (history.data?.length ?? 0) === 0 ? (
              <div className="p-5">
                <EmptyState icon={<Icon.Scan />} title="No scans yet" />
              </div>
            ) : (
              <ul className="divide-y divide-ink-850">
                {(history.data ?? []).slice(0, 6).map((s) => (
                  <li key={s.id}>
                    <Link
                      href={`/app/scans/${s.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-ink-850/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] text-fog-200">
                          {repoName(s.repo_id)}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-fog-500">
                          {shortSha(s.commit_hash) ?? "—"} · {relativeTime(s.created_at)}
                        </p>
                      </div>
                      <ScanStatusPill status={s.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Severity distribution */}
        <Card>
          <CardHeader
            title="Where the risk sits"
            subtitle="Severity distribution across the latest scan of every repository"
          />
          <div className="p-5">
            {loading ? (
              <Skeleton className="h-14" />
            ) : (
              <SeverityBar
                counts={{
                  critical: stats.criticals,
                  high: stats.highs,
                  medium: stats.mediums,
                  low: stats.lows,
                  // History rows carry no info count; it is what is left.
                  info: Math.max(
                    0,
                    stats.findings -
                      stats.criticals -
                      stats.highs -
                      stats.mediums -
                      stats.lows,
                  ),
                }}
              />
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
