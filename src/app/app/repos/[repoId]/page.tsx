"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { RiskGauge } from "@/components/app/risk-gauge";
import { ScanStatusPill, SeverityBar } from "@/components/app/bits";
import { CommitHash, ScanHistoryTable } from "@/components/app/scan-history";
import { PrChecksCard } from "@/components/app/pr-checks-card";
import { ScheduleCard } from "@/components/app/schedule-card";
import { DeploymentCard } from "@/components/app/deployment-card";
import { DismissalsCard } from "@/components/app/dismissals-card";
import { useConfirm } from "@/components/ui/confirm-dialog";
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
import { PageTabs } from "@/components/ui/tabs";
import { SevDot } from "@/components/app/findings-workbench";
import { useQueryState } from "@/lib/use-query-state";
import { announceReposChanged } from "@/lib/use-stored-state";
import { SEVERITY_ORDER } from "@/lib/severity";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { absoluteTime, relativeTime, shortSha } from "@/lib/format";
import { TERMINAL_STATUSES, type ScanJob, type ScanMode } from "@/lib/api/types";

type RepoTab = "latest" | "history" | "settings";
const REPO_TABS: readonly RepoTab[] = ["latest", "history", "settings"];

export default function RepoDetailPage() {
  const { repoId } = useParams<{ repoId: string }>();
  const { workspace } = useSession();
  const router = useRouter();
  const confirm = useConfirm();
  const wsId = workspace?.id;
  const [detaching, setDetaching] = useState(false);
  const [tab, setTab] = useQueryState<RepoTab>("tab", "latest", REPO_TABS);

  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [liveScan, setLiveScan] = useState<ScanJob | null>(null);

  async function togglePin() {
    if (!repo.data || !wsId) return;
    setActionError(null);
    try {
      await api.repos.update(wsId, repoId, { pinned: !repo.data.pinned });
      repo.reload();
      announceReposChanged();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not pin this repository");
    }
  }

  const repo = useAsync(() => api.repos.get(wsId!, repoId), [wsId, repoId], {
    enabled: !!wsId,
  });
  const scans = useAsync(() => api.repos.scans(wsId!, repoId), [wsId, repoId], {
    enabled: !!wsId,
  });
  // Read live from GitHub. If it cannot be read, the default branch is still
  // offered, which is what a scan used before branches could be picked.
  const branches = useAsync(() => api.repos.branches(wsId!, repoId), [wsId, repoId], {
    enabled: !!wsId,
  });
  const [branch, setBranch] = useState<string>("");
  const modes = useAsync(() => api.scans.modes(), []);
  const [mode, setMode] = useState<ScanMode>("standard");
  const modeInfo = modes.data?.find((m) => m.mode === mode);
  // pr mode diffs the chosen branch against a base branch.
  const [baseRef, setBaseRef] = useState<string>("");
  const defaultBranch = repo.data?.default_branch ?? "main";
  const branchNames = useMemo(() => {
    const names = (branches.data ?? []).map((b) => b.name);
    return names.includes(defaultBranch) ? names : [defaultBranch, ...names];
  }, [branches.data, defaultBranch]);
  const selectedBranch = branch || defaultBranch;
  const selectedBase = baseRef || defaultBranch;
  // pr mode needs a branch different from its base; nothing to diff otherwise.
  const prSameBranch = mode === "pr" && selectedBranch === selectedBase;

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

  /**
   * Adopt an already-running scan on load. `liveScan` is only set when this
   * tab starts or cancels a scan, so after a reload -- or a scan started in
   * another tab -- the page would show the Run controls with no Cancel button,
   * while the server refuses a new scan because one is already running: a dead
   * end. The scan list carries the repo's current active scan (at most one),
   * so fetch its full record and treat it as ours; polling, the Cancel button
   * and the running card then all work.
   */
  useEffect(() => {
    if (liveScan) return;
    const active = (scans.data ?? []).find(
      (s) => !TERMINAL_STATUSES.has(s.status),
    );
    if (!active) return;
    let abandoned = false;
    void (async () => {
      try {
        const full = await api.scans.get(active.id);
        if (!abandoned) setLiveScan(full);
      } catch {
        /* transient — a later list refresh will try again */
      }
    })();
    return () => {
      abandoned = true;
    };
  }, [scans.data, liveScan]);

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
        medium_count: liveScan.medium_count,
        low_count: liveScan.low_count,
        commit_hash: liveScan.commit_hash,
        branch: liveScan.branch,
        pr_number: liveScan.pr_number ?? null,
        created_at: liveScan.created_at,
        finished_at: liveScan.finished_at,
      });
    }
    return list;
  }, [scans.data, liveScan]);

  // The posture is the default branch's: a feature-branch scan says what
  // that branch would ship, not what is live.
  const latestSucceededId = useMemo(
    () =>
      history.find(
        (s) =>
          s.status === "succeeded" &&
          !s.pr_number &&
          (!s.branch || s.branch === defaultBranch),
      )?.id ?? null,
    [history, defaultBranch],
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
      const job = await api.scans.create(
        repoId,
        mode,
        selectedBranch === defaultBranch ? undefined : selectedBranch,
        mode === "pr" ? selectedBase : undefined,
      );
      setLiveScan(job);
      // The API answers "failed" straight away when it cannot queue the
      // scan; say why here rather than leaving only a red row in the history.
      if (job.status === "failed") {
        setActionError(job.error_message ?? "The scan could not be started.");
      }
      scans.reload();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Could not start the scan",
      );
    } finally {
      setStarting(false);
    }
  }, [repoId, scans, mode, selectedBranch, defaultBranch, selectedBase]);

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
    const ok = await confirm({
      title: `Detach ${repo.data?.full_name ?? "this repository"}?`,
      message:
        "Vemirix stops scanning it. Past scans and reports are kept, and you can attach it again later.",
      confirmLabel: "Detach",
      tone: "danger",
    });
    if (!ok) return;
    setDetaching(true);
    try {
      await api.repos.detach(wsId, repoId);
      router.push("/app/repos");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not detach");
      setDetaching(false);
    }
  }

  return (
    <>
      <PageHeader
        breadcrumb={[{ href: "/app/repos", label: "Repositories" }]}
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
              {repo.data.group && (
                <Link href="/app/repos">
                  <Chip>
                    <Icon.Folder width={11} height={11} />
                    {repo.data.group}
                  </Chip>
                </Link>
              )}
              <button
                type="button"
                aria-pressed={repo.data.pinned}
                onClick={() => void togglePin()}
                title={repo.data.pinned ? "Unpin from the top of your lists" : "Pin to the top of your lists"}
                className={
                  repo.data.pinned
                    ? "inline-flex items-center gap-1 rounded-full bg-iris-500/15 px-2 py-0.5 text-[11.5px] font-medium text-iris-200 ring-1 ring-iris-500/40"
                    : "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium text-fog-400 ring-1 ring-ink-700 hover:text-fog-200"
                }
              >
                <Icon.Pin width={11} height={11} />
                {repo.data.pinned ? "Pinned" : "Pin"}
              </button>
            </>
          )
        }
        action={
          inFlight ? (
            <Button variant="secondary" onClick={() => void cancelScan()}>
              Cancel scan
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="scan-branch" className="sr-only">
                Branch to scan
              </label>
              <div className="relative">
                <Icon.Code
                  width={14}
                  height={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fog-500"
                />
                <select
                  id="scan-branch"
                  value={selectedBranch}
                  onChange={(e) => setBranch(e.target.value)}
                  title={branches.error ? `Branches could not be loaded: ${branches.error}` : undefined}
                  className="h-10 max-w-[220px] rounded-lg border border-ink-700 bg-ink-850 pl-8 pr-3 text-sm text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25"
                >
                  {branchNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                      {name === defaultBranch ? " (default)" : ""}
                    </option>
                  ))}
                </select>
              </div>
              <label htmlFor="scan-mode" className="sr-only">
                Scan mode
              </label>
              <select
                id="scan-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value as ScanMode)}
                title={modeInfo?.description}
                className="h-10 rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25"
              >
                {(modes.data ?? []).map((m) => (
                  <option
                    key={m.mode}
                    value={m.mode}
                    disabled={!m.available}
                    title={m.reason ?? m.description}
                  >
                    {m.label}
                    {m.available ? "" : " (unavailable)"}
                  </option>
                ))}
                {!modes.data && <option value="standard">Standard</option>}
              </select>
              {mode === "pr" && (
                <>
                  <span className="text-sm text-fog-500">vs</span>
                  <label htmlFor="scan-base" className="sr-only">
                    Base branch to diff against
                  </label>
                  <div className="relative">
                    <Icon.Code
                      width={14}
                      height={14}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fog-500"
                    />
                    <select
                      id="scan-base"
                      value={selectedBase}
                      onChange={(e) => setBaseRef(e.target.value)}
                      title="Only findings new against this base branch are reported"
                      className="h-10 max-w-[220px] rounded-lg border border-ink-700 bg-ink-850 pl-8 pr-3 text-sm text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25"
                    >
                      {branchNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                          {name === defaultBranch ? " (default)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              <Button
                loading={starting}
                disabled={prSameBranch}
                title={
                  prSameBranch
                    ? "Pick a branch different from the base to compare against"
                    : undefined
                }
                onClick={() => void startScan()}
              >
                <Icon.Scan width={16} height={16} />
                Run scan
              </Button>
            </div>
          )
        }
      />

      <PageTabs<RepoTab>
        ariaLabel="Repository views"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "latest", label: "Latest scan" },
          { value: "history", label: "History", count: history.length },
          { value: "settings", label: "Settings" },
        ]}
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        {(repo.error || actionError) && (
          <ErrorNote>{repo.error ?? actionError}</ErrorNote>
        )}

        {inFlight && <RunningScanCard scan={inFlight} />}

        {tab === "latest" && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
            {/* Current posture */}
            <Card className="flex flex-col items-center p-6">
              {repo.loading || latest.loading ? (
                <Skeleton className="size-[148px] rounded-full" />
              ) : (
                <RiskGauge score={latest.data?.risk_score ?? null} counts={latest.data} />
              )}

              <p className="mt-5 text-center text-[12.5px] leading-relaxed text-fog-400">
                {latest.data ? (
                  <>
                    From scan{" "}
                    <Link
                      href={`/app/scans/${latest.data.id}`}
                      title={latest.data.commit_hash ?? undefined}
                      className="font-mono text-iris-300 hover:text-iris-200"
                    >
                      {shortSha(latest.data.commit_hash) ?? "view"}
                    </Link>{" "}
                    · {relativeTime(latest.data.finished_at)}
                  </>
                ) : (
                  "Run a scan to get a score."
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

            <LatestFindings scanId={latestSucceededId} onRun={() => void startScan()} starting={starting} />
          </div>
        )}

        {tab === "history" && (
          <Card>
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
                  body="Run one to get your first score."
                  action={
                    <Button size="sm" loading={starting} onClick={() => void startScan()}>
                      Run scan
                    </Button>
                  }
                />
              </div>
            ) : (
              <ScanHistoryTable scans={history} currentId={latestSucceededId} />
            )}
          </Card>
        )}

        {tab === "settings" && (
          <>
            {repo.data && wsId && (
              <DeploymentCard repo={repo.data} workspaceId={wsId} onChanged={repo.reload} />
            )}

            {repo.data && wsId && (
              <ScheduleCard repo={repo.data} workspaceId={wsId} onChanged={repo.reload} />
            )}

            {repo.data && wsId && (
              <PrChecksCard repo={repo.data} workspaceId={wsId} onChanged={repo.reload} />
            )}

            {wsId && <DismissalsCard workspaceId={wsId} repoId={repoId} />}

            {/* Danger zone */}
            <Card className="border-ink-800">
              <CardHeader
                title="Detach repository"
                subtitle="Stops scanning. Past scans are kept."
                action={
                  <Button variant="danger" size="sm" loading={detaching} onClick={() => void detach()}>
                    Detach
                  </Button>
                }
              />
            </Card>
          </>
        )}
      </div>
    </>
  );
}

/**
 * The latest scan's worst findings, so the repository page answers "what do
 * I fix here" without opening the scan. Each one opens in the scan's
 * Findings tab.
 */
function LatestFindings({
  scanId,
  onRun,
  starting,
}: {
  scanId: string | null;
  onRun: () => void;
  starting: boolean;
}) {
  const findings = useAsync(() => api.scans.findings(scanId!), [scanId], { enabled: !!scanId });
  const sorted = useMemo(
    () =>
      [...(findings.data ?? [])]
        .filter((f) => !f.suppressed)
        .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.confidence - a.confidence),
    [findings.data],
  );
  const top = sorted.slice(0, 8);

  if (!scanId) {
    return (
      <Card>
        <div className="p-5">
          <EmptyState
            icon={<Icon.Scan />}
            title="No finished scan yet"
            body="Run one to see what to fix here."
            action={
              <Button size="sm" loading={starting} onClick={onRun}>
                Run scan
              </Button>
            }
          />
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="What to fix here"
        subtitle={sorted.length ? `${sorted.length} open finding${sorted.length === 1 ? "" : "s"} in the latest scan, worst first.` : undefined}
        action={
          <Link
            href={`/app/scans/${scanId}`}
            className="text-[13px] font-medium text-iris-300 hover:text-iris-200"
          >
            Open scan
          </Link>
        }
      />
      {findings.loading && !findings.data ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      ) : findings.error ? (
        <div className="p-5">
          <ErrorNote>{findings.error}</ErrorNote>
        </div>
      ) : top.length === 0 ? (
        <p className="flex items-center gap-2 px-5 pb-5 text-[13px] text-[var(--color-sev-pass)]">
          <Icon.ShieldCheck width={15} height={15} />
          No open findings in the latest scan.
        </p>
      ) : (
        <ul className="border-t border-ink-850">
          {top.map((f) => (
            <li key={f.id}>
              <Link
                href={`/app/scans/${scanId}?tab=findings&f=${encodeURIComponent(f.id)}`}
                className="flex items-start gap-3 border-b border-ink-850/70 px-5 py-2.5 transition-colors hover:bg-ink-850/70"
              >
                <SevDot severity={f.severity} className="mt-1.5" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] leading-snug text-fog-100">{f.title}</span>
                  {f.file_path && (
                    <span className="mt-0.5 block truncate font-mono text-[11.5px] text-fog-500">
                      {f.file_path}
                      {f.line_start ? `:${f.line_start}` : ""}
                    </span>
                  )}
                </span>
                <Icon.ChevronRight width={14} height={14} className="mt-1 shrink-0 text-ink-600" />
              </Link>
            </li>
          ))}
          {sorted.length > top.length && (
            <li>
              <Link
                href={`/app/scans/${scanId}?tab=findings`}
                className="block px-5 py-3 text-[13px] font-medium text-iris-300 hover:text-iris-200"
              >
                See all {sorted.length}
              </Link>
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}

/** Live panel shown while a scan is in flight. */
function RunningScanCard({ scan }: { scan: ScanJob }) {
  const stages = [
    { key: "clone", label: "Cloning into sandbox" },
    { key: "scan", label: "Running scanners" },
    ...(scan.mode === "live" ? [{ key: "active", label: "Probing the live site" }] : []),
    ...(scan.mode === "deep" ? [{ key: "ai", label: "AI agent triage" }] : []),
    { key: "normalize", label: "Normalizing and scoring" },
  ];
  const activeIndex = scan.status === "queued" ? 0 : 1;

  return (
    <Card className="overflow-hidden border-iris-700/40">
      <div className="sweep flex flex-wrap items-center justify-between gap-4 px-5 py-4">
        <div className="flex items-center gap-3">
          <ScanStatusPill status={scan.status} />
          <span className="flex items-center gap-2 text-[12.5px] text-fog-400">
            <CommitHash hash={scan.commit_hash} pending />
            {scan.branch && <span>· {scan.branch}</span>}
          </span>
        </div>
        <span className="text-[12.5px] text-fog-500">
          Started {absoluteTime(scan.created_at)}
        </span>
      </div>

      <ol
        className={`grid gap-px border-t border-ink-800 bg-ink-800 ${
          stages.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3"
        }`}
      >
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
