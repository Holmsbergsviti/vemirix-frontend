"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { RiskGauge, RiskBar } from "@/components/app/risk-gauge";
import { ScanStatusPill, SeverityBar } from "@/components/app/bits";
import { DeploymentCard } from "@/components/app/deployment-card";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  EmptyState,
  ErrorNote,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { absoluteTime, relativeTime } from "@/lib/format";
import { TERMINAL_STATUSES, type ScanJob } from "@/lib/api/types";

export default function RepoDetailPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const { workspace } = useSession();
  const router = useRouter();
  const wsId = workspace?.id;

  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveScan, setLiveScan] = useState<ScanJob | null>(null);

  const repo = useAsync(() => api.repos.get(wsId!, repoId), [wsId, repoId], {
    enabled: !!wsId,
  });
  const scans = useAsync(() => api.repos.scans(wsId!, repoId), [wsId, repoId], {
    enabled: !!wsId,
  });

  /**
   * Poll an in-flight scan every 2.5s until it reaches a terminal status.
   *
   * Polling rather than a socket because the backend has no push channel — and
   * because a scan takes minutes, so the request cost is negligible and a
   * missed tick is invisible.
   */
  useEffect(() => {
    if (!liveScan || TERMINAL_STATUSES.has(liveScan.status)) return;

    const timer = setInterval(async () => {
      try {
        const next = await api.scans.get(liveScan.id);
        setLiveScan(next);
        if (TERMINAL_STATUSES.has(next.status)) {
          scans.reload();
        }
      } catch {
        /* transient — the next tick will retry */
      }
    }, 2_500);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveScan?.id, liveScan?.status]);

  const history = useMemo(() => {
    const list = [...(scans.data ?? [])];
    if (liveScan && !list.some((s) => s.id === liveScan.id)) {
      list.unshift({
        id: liveScan.id,
        status: liveScan.status,
        risk_score: liveScan.risk_score,
        score_version: liveScan.score_version,
        findings_count: liveScan.findings_count,
        critical_count: liveScan.critical_count,
        high_count: liveScan.high_count,
        commit_hash: liveScan.commit_hash,
        branch: liveScan.branch,
        created_at: liveScan.created_at,
      });
    }
    return list;
  }, [scans.data, liveScan]);

  const latestSucceededId = useMemo(
    () => history.find((s) => s.status === "succeeded")?.id ?? null,
    [history],
  );

  /**
   * The full record for the latest succeeded scan.
   *
   * The history endpoint returns only critical and high counts, so the exact
   * severity breakdown needs one extra fetch of `/scans/{id}`.
   */
  const latest = useAsync(
    () => api.scans.get(latestSucceededId!),
    [latestSucceededId],
    { enabled: !!latestSucceededId },
  );

  const inFlight =
    liveScan && !TERMINAL_STATUSES.has(liveScan.status) ? liveScan : null;

  const startScan = useCallback(async () => {
    setStarting(true);
    setActionError(null);
    try {
      const job = await api.scans.create(repoId, "safe");
      setLiveScan(job);
      scans.reload();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Could not start the scan",
      );
    } finally {
      setStarting(false);
    }
  }, [repoId, scans]);

  const cancelScan = useCallback(async () => {
    if (!liveScan) return;
    try {
      setLiveScan(await api.scans.cancel(liveScan.id));
      scans.reload();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Could not cancel the scan",
      );
    }
  }, [liveScan, scans]);

  async function detach() {
    if (!wsId) return;
    try {
      await api.repos.detach(wsId, repoId);
      router.push("/app/repos");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not detach");
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb={[
          { href: "/app", label: "Overview" },
          { href: "/app/repos", label: "Repositories" },
        ]}
        title={repo.data?.full_name ?? "Repository"}
        description={repo.data?.description ?? undefined}
        meta={
          repo.data && (
            <>
              <Chip>{repo.data.is_private ? "Private" : "Public"}</Chip>
              <Chip>
                <Icon.Code width={11} height={11} />
                {repo.data.default_branch}
              </Chip>
              <Chip>
                <Icon.Github width={11} height={11} />
                {repo.data.github_repo_id}
              </Chip>
            </>
          )
        }
        action={
          inFlight ? (
            <Button variant="secondary" onClick={() => void cancelScan()}>
              Cancel scan
            </Button>
          ) : (
            <Button loading={starting} onClick={() => void startScan()}>
              <Icon.Scan width={16} height={16} />
              Run scan
            </Button>
          )
        }
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        {(repo.error || actionError) && (
          <ErrorNote>{repo.error ?? actionError}</ErrorNote>
        )}

        {inFlight && <RunningScanCard scan={inFlight} />}

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Current posture */}
          <Card className="flex flex-col items-center p-6">
            {repo.loading || latest.loading ? (
              <Skeleton className="size-[148px] rounded-full" />
            ) : (
              <RiskGauge score={latest.data?.risk_score ?? null} />
            )}

            <p className="mt-5 text-center text-[12.5px] leading-relaxed text-fog-400">
              {latest.data ? (
                <>
                  From scan{" "}
                  <Link
                    href={`/app/scans/${latest.data.id}`}
                    className="font-mono text-iris-300 hover:text-iris-200"
                  >
                    {latest.data.commit_hash}
                  </Link>{" "}
                  · {relativeTime(latest.data.finished_at)}
                </>
              ) : (
                "This repository has no succeeded scan yet."
              )}
            </p>

            {latest.data && (
              <div className="mt-5 w-full border-t border-ink-800 pt-5">
                <SeverityBar
                  counts={{
                    critical: latest.data.critical_count,
                    high: latest.data.high_count,
                    medium: latest.data.medium_count,
                    low: latest.data.low_count,
                    info: latest.data.info_count,
                  }}
                />
              </div>
            )}
          </Card>

          {repo.data && wsId && (
            <DeploymentCard
              repo={repo.data}
              workspaceId={wsId}
              onChanged={repo.reload}
            />
          )}

          {/* Scan history */}
          <Card>
            <CardHeader
              title="Scan history"
              subtitle="Every scan run against this repository"
            />
            {scans.loading ? (
              <div className="space-y-2 p-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-12" />
                ))}
              </div>
            ) : history.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Icon.Scan />}
                  title="No scans yet"
                  body="Run the first scan to establish a baseline for this repository."
                  action={
                    <Button
                      size="sm"
                      loading={starting}
                      onClick={() => void startScan()}
                    >
                      Run scan
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr className="border-b border-ink-850 text-[11.5px] uppercase tracking-wider text-fog-500">
                      <th className="px-5 py-2.5 font-medium">Commit</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium">Risk</th>
                      <th className="px-3 py-2.5 font-medium">Findings</th>
                      <th className="px-5 py-2.5 font-medium">Started</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-850">
                    {history.map((s) => (
                      <tr
                        key={s.id}
                        className="cursor-pointer transition-colors hover:bg-ink-850/60"
                        onClick={() => router.push(`/app/scans/${s.id}`)}
                      >
                        <td className="px-5 py-3">
                          <span className="font-mono text-[12.5px] text-fog-100">
                            {s.commit_hash ?? "—"}
                          </span>
                          <span className="ml-2 text-[11.5px] text-fog-500">
                            {s.branch}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <ScanStatusPill status={s.status} />
                        </td>
                        <td className="px-3 py-3">
                          <RiskBar score={s.risk_score} />
                        </td>
                        <td className="px-3 py-3 text-[13px] tabular-nums text-fog-300">
                          {s.findings_count}
                          {s.critical_count > 0 && (
                            <span className="ml-1.5 text-[11.5px] text-[var(--color-sev-critical)]">
                              {s.critical_count} crit
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-[12.5px] text-fog-400">
                          {relativeTime(s.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Danger zone */}
        <Card className="border-ink-800">
          <CardHeader
            title="Detach repository"
            subtitle="Vemirix stops scanning this repository. Existing scans and reports are kept."
            action={
              <Button variant="danger" size="sm" onClick={() => void detach()}>
                Detach
              </Button>
            }
          />
        </Card>
      </div>
    </>
  );
}

/** Live panel shown while a scan is in flight. */
function RunningScanCard({ scan }: { scan: ScanJob }) {
  const stages = [
    { key: "clone", label: "Cloning into sandbox" },
    { key: "scan", label: "Running scanners" },
    { key: "normalize", label: "Normalizing and scoring" },
  ];
  const activeIndex = scan.status === "queued" ? 0 : 1;

  return (
    <Card className="overflow-hidden border-iris-700/40">
      <div className="sweep flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div className="flex items-center gap-3">
          <ScanStatusPill status={scan.status} />
          <span className="font-mono text-[12.5px] text-fog-400">
            {scan.commit_hash} · {scan.branch}
          </span>
        </div>
        <span className="text-[12.5px] text-fog-500">
          Started {absoluteTime(scan.created_at)}
        </span>
      </div>

      <ol className="grid gap-px border-t border-ink-800 bg-ink-800 sm:grid-cols-3">
        {stages.map((s, i) => (
          <li key={s.key} className="flex items-center gap-2.5 bg-ink-900 px-5 py-3">
            {i < activeIndex ? (
              <Icon.Check
                width={15}
                height={15}
                className="text-[var(--color-sev-pass)]"
              />
            ) : i === activeIndex ? (
              <span className="relative flex size-2.5 text-iris-400">
                <span className="size-2.5 rounded-full bg-iris-400" />
                <span className="pulse-ring absolute inset-0 rounded-full" />
              </span>
            ) : (
              <span className="size-2.5 rounded-full border border-ink-700" />
            )}
            <span
              className={
                i <= activeIndex
                  ? "text-[13px] text-fog-200"
                  : "text-[13px] text-fog-500"
              }
            >
              {s.label}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
