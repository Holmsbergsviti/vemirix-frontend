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

  /** The most recent succeeded scan per repository. A PR check scores only a
   *  pull request's additions, so it never stands for the repository. */
  const latestByRepo = useMemo(() => {
    const map = new Map<string, ScanHistoryEntry>();
    for (const s of history.data ?? []) {
      if (s.status === "succeeded" && !s.pr_number && !map.has(s.repo_id)) map.set(s.repo_id, s);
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
                hint="worst repository"
              />
              <StatTile
                label="Open critical"
                value={stats.criticals}
                tone={stats.criticals > 0 ? "critical" : "pass"}
                hint={
                  stats.criticals > 0
                    ? "act on these today"
                    : "none open"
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

        <NeedsYou
          loading={loading}
          repos={repos.data ?? []}
          history={history.data ?? []}
          latestByRepo={latestByRepo}
        />

        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          {/* Repositories by risk */}
          <Card>
            <CardHeader
              title="Repositories by risk"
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
            <CardHeader title="Recent scans" />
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
        <RiskTrendCard workspaceId={wsId} />

        <Card>
          <CardHeader
            title="Findings by severity"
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

type Todo = {
  key: string;
  tone: "critical" | "high" | "warn" | "muted";
  title: string;
  detail: string;
  href: string;
  action: string;
};

/**
 * What needs someone today, across every repository: open critical and high
 * findings, failed scans, repositories never scanned or not scanned lately.
 * Each line goes straight to the place to act on it.
 */
function NeedsYou({
  loading,
  repos,
  history,
  latestByRepo,
}: {
  loading: boolean;
  repos: { id: string; full_name: string }[];
  history: ScanHistoryEntry[];
  latestByRepo: Map<string, ScanHistoryEntry>;
}) {
  const todos = useMemo(() => {
    const out: Todo[] = [];
    const STALE_DAYS = 14;
    for (const r of repos) {
      const latest = latestByRepo.get(r.id);
      const newest = history.find((s) => s.repo_id === r.id);
      if (latest && (latest.critical_count || latest.high_count)) {
        const parts = [
          latest.critical_count && `${latest.critical_count} critical`,
          latest.high_count && `${latest.high_count} high`,
        ].filter(Boolean);
        out.push({
          key: `f-${r.id}`,
          tone: latest.critical_count ? "critical" : "high",
          title: r.full_name,
          detail: `${parts.join(", ")} open`,
          href: `/app/scans/${latest.id}?tab=findings`,
          action: "Open findings",
        });
      }
      if (newest && newest.status === "failed") {
        out.push({
          key: `x-${r.id}`,
          tone: "warn",
          title: r.full_name,
          detail: `Last scan failed ${relativeTime(newest.created_at)}`,
          href: `/app/scans/${newest.id}`,
          action: "See why",
        });
      }
      if (!newest) {
        out.push({
          key: `n-${r.id}`,
          tone: "muted",
          title: r.full_name,
          detail: "Never scanned",
          href: `/app/repos/${r.id}`,
          action: "Run first scan",
        });
      } else if (
        latest &&
        Date.now() - new Date(latest.created_at).getTime() > STALE_DAYS * 86_400_000 &&
        newest.status !== "failed"
      ) {
        out.push({
          key: `s-${r.id}`,
          tone: "muted",
          title: r.full_name,
          detail: `Last scanned ${relativeTime(latest.created_at)}`,
          href: `/app/repos/${r.id}`,
          action: "Scan again",
        });
      }
    }
    const rank = { critical: 0, high: 1, warn: 2, muted: 3 };
    return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
  }, [repos, history, latestByRepo]);

  if (loading) return <Skeleton className="h-[140px]" />;
  if (repos.length === 0) return null;

  return (
    <Card>
      <CardHeader
        title="Needs you"
        subtitle={todos.length ? `${todos.length} thing${todos.length === 1 ? "" : "s"} to act on, most urgent first.` : undefined}
      />
      {todos.length === 0 ? (
        <p className="flex items-center gap-2 px-5 pb-5 text-[13px] text-[var(--color-sev-pass)]">
          <Icon.ShieldCheck width={15} height={15} />
          All clear: no critical or high findings open, and every repository was scanned lately.
        </p>
      ) : (
        <ul className="border-t border-ink-850">
          {todos.map((t) => (
            <li key={t.key}>
              <Link
                href={t.href}
                className="flex items-center gap-3 border-b border-ink-850/70 px-5 py-3 transition-colors last:border-b-0 hover:bg-ink-850/60"
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    background:
                      t.tone === "critical"
                        ? "var(--color-sev-critical)"
                        : t.tone === "high"
                          ? "var(--color-sev-high)"
                          : t.tone === "warn"
                            ? "var(--color-sev-medium)"
                            : "var(--color-ink-600)",
                  }}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-fog-100">{t.title}</span>
                  <span className="block text-[12px] text-fog-500">{t.detail}</span>
                </span>
                <span className="shrink-0 text-[12.5px] font-medium text-iris-300">{t.action}</span>
                <Icon.ChevronRight width={14} height={14} className="shrink-0 text-ink-600" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
