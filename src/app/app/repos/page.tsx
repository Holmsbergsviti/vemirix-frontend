"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/app/shell";
import { RiskBar } from "@/components/app/risk-gauge";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorNote,
  SearchInput,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { relativeTime } from "@/lib/format";
import { ApiError, GITHUB_REAUTH, type GithubRepo } from "@/lib/api/types";
import { rememberReturnTo } from "@/lib/return-to";

export default function ReposPage() {
  const { workspace } = useSession();
  const wsId = workspace?.id;
  const [query, setQuery] = useState("");
  const [connectOpen, setConnectOpen] = useState(false);

  const repos = useAsync(() => api.repos.list(wsId!), [wsId], { enabled: !!wsId });

  const filtered = useMemo(() => {
    const list = repos.data ?? [];
    if (!query.trim()) return list;
    const q = query.toLowerCase();
    return list.filter((r) => r.full_name.toLowerCase().includes(q));
  }, [repos.data, query]);

  return (
    <>
      <PageHeader
        title="Repositories"
        description="Repositories attached to this workspace. Attaching one grants Vemirix read access for scanning; detaching it keeps the scan history."
        action={
          <Button onClick={() => setConnectOpen(true)}>
            <Icon.Plus width={16} height={16} />
            Connect repository
          </Button>
        }
      />

      <div className="space-y-5 px-5 py-6 sm:px-8">
        {repos.error && <ErrorNote>{repos.error}</ErrorNote>}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter repositories"
            className="w-full max-w-xs"
          />
          {repos.data && (
            <p className="text-[12.5px] text-fog-500">
              {filtered.length} of {repos.data.length}
            </p>
          )}
        </div>

        {repos.loading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[70px]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Icon.Repo />}
            title={query ? "Nothing matches that filter" : "No repositories yet"}
            body={
              query
                ? undefined
                : "Connect a GitHub repository to run your first scan. Vemirix reads only what you grant it."
            }
            action={
              query ? undefined : (
                <Button size="sm" onClick={() => setConnectOpen(true)}>
                  Connect repository
                </Button>
              )
            }
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/app/repos/${r.id}`}
                  className="flex flex-wrap items-center gap-4 rounded-[var(--radius-card)] border border-ink-750 bg-ink-900/70 px-5 py-4 transition-colors hover:border-ink-700 hover:bg-ink-850/70"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink-800 text-fog-400">
                    <Icon.Repo width={17} height={17} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-[14px] font-medium text-fog-100">
                        {r.full_name}
                      </p>
                      {r.is_private ? (
                        <Chip>
                          <Icon.Lock width={10} height={10} />
                          Private
                        </Chip>
                      ) : (
                        <Chip>Public</Chip>
                      )}
                    </div>
                    <p className="mt-1 truncate text-[12px] text-fog-500">
                      {r.description ?? `Default branch: ${r.default_branch}`}
                    </p>
                  </div>

                  <div className="flex items-center gap-5">
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-fog-500">
                        Latest risk
                      </p>
                      <div className="mt-1 flex justify-end">
                        <RepoRisk workspaceId={wsId!} repoId={r.id} />
                      </div>
                    </div>
                    <Icon.ChevronRight width={16} height={16} className="text-ink-600" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {connectOpen && wsId && (
        <ConnectDialog
          workspaceId={wsId}
          attached={new Set((repos.data ?? []).map((r) => r.github_repo_id))}
          onClose={() => setConnectOpen(false)}
          onAttached={() => {
            setConnectOpen(false);
            repos.reload();
          }}
        />
      )}
    </>
  );
}

/**
 * Latest risk score for one repository.
 *
 * `RepoOut` carries no score, so each row asks the scan-history endpoint for
 * its own. Rendered as its own component so a slow or failing history request
 * degrades one row rather than blocking the whole list.
 */
function RepoRisk({
  workspaceId,
  repoId,
}: {
  workspaceId: string;
  repoId: string;
}) {
  const scans = useAsync(
    () => api.repos.scans(workspaceId, repoId),
    [workspaceId, repoId],
  );

  if (scans.loading) return <Skeleton className="h-4 w-24" />;

  const latest = (scans.data ?? []).find((s) => s.status === "succeeded");
  if (!latest) {
    return <span className="text-[12.5px] text-fog-500">never scanned</span>;
  }

  return (
    <div className="flex items-center gap-2">
      <RiskBar score={latest.risk_score} counts={latest} />
      <span className="text-[11px] text-fog-500">
        {relativeTime(latest.created_at)}
      </span>
    </div>
  );
}

// ── Connect dialog ─────────────────────────────────────────────────────────

/** GitHub's page size for the repository list. */
const GITHUB_PAGE = 50;

function ConnectDialog({
  workspaceId,
  attached,
  onClose,
  onAttached,
}: {
  workspaceId: string;
  /** GitHub ids of repositories already in this workspace. */
  attached: Set<number>;
  onClose: () => void;
  onAttached: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [attaching, setAttaching] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const available = useAsync(() => api.github.repos(1, GITHUB_PAGE), []);
  const [reconnecting, setReconnecting] = useState(false);

  // Further pages of the GitHub list. Only the first page used to be read,
  // so anyone with more than 50 repositories could not find the rest.
  const [more, setMore] = useState<GithubRepo[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastFetched, setLastFetched] = useState(0);
  // A full page means GitHub may have another one.
  const lastPageFull =
    (page === 1 ? (available.data?.length ?? 0) : lastFetched) === GITHUB_PAGE;

  async function loadMore() {
    setLoadingMore(true);
    setError(null);
    try {
      const next = await api.github.repos(page + 1, GITHUB_PAGE);
      setMore((m) => [...m, ...next]);
      setPage((p) => p + 1);
      setLastFetched(next.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load more repositories");
    } finally {
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Your Vemirix session is fine; only the GitHub grant lapsed. Go through
  // GitHub again and come back here rather than to the dashboard.
  async function reconnectGithub() {
    setReconnecting(true);
    rememberReturnTo("/app/repos");
    try {
      await api.auth.startGithubOAuth();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach GitHub");
      setReconnecting(false);
    }
  }

  const filtered = useMemo(() => {
    const seen = new Set<number>();
    const list = [...(available.data ?? []), ...more].filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    });
    if (!query.trim()) return list;
    const q = query.toLowerCase();
    return list.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q),
    );
  }, [available.data, more, query]);

  async function attach(gh: GithubRepo) {
    setAttaching(gh.id);
    setError(null);
    setErrorCode(null);
    try {
      const repo = await api.repos.attach(workspaceId, gh);
      onAttached();
      router.push(`/app/repos/${repo.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not attach that repository");
      setErrorCode(e instanceof ApiError ? e.code : null);
      setAttaching(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Connect a repository"
      onClick={onClose}
    >
      <Card
        className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-b-none bg-ink-900 sm:rounded-[var(--radius-card)]"
      >
        <div onClick={(e) => e.stopPropagation()} className="flex min-h-0 flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-ink-750 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold text-fog-100">
                Connect a repository
              </h2>
              <p className="mt-0.5 text-[12.5px] text-fog-400">
                Repositories your GitHub grant exposes to Vemirix.
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
            >
              <Icon.Close />
            </button>
          </div>

          <div className="border-b border-ink-750 px-5 py-3">
            <SearchInput value={query} onChange={setQuery} placeholder="Search repositories" />
          </div>

          <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
            {available.loading ? (
              <div className="space-y-2 p-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-14" />
                ))}
              </div>
            ) : available.error ? (
              <div className="space-y-3 p-5">
                <ErrorNote>
                  {available.errorCode === GITHUB_REAUTH
                    ? available.error
                    : `${available.error} — connecting a repository needs a GitHub grant.`}
                </ErrorNote>
                {available.errorCode === GITHUB_REAUTH && (
                  <Button
                    size="sm"
                    loading={reconnecting}
                    onClick={() => void reconnectGithub()}
                  >
                    <Icon.Github width={15} height={15} />
                    Reconnect GitHub
                  </Button>
                )}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={<Icon.Github />} title="Nothing to show" />
              </div>
            ) : (
              <ul className="divide-y divide-ink-850">
                {filtered.map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[13.5px] font-medium text-fog-100">
                          {r.full_name}
                        </p>
                        {r.private && <Icon.Lock width={11} height={11} className="text-fog-500" />}
                      </div>
                      {r.description && (
                        <p className="mt-0.5 truncate text-[12px] text-fog-500">
                          {r.description}
                        </p>
                      )}
                    </div>
                    {attached.has(r.id) ? (
                      <Chip>
                        <Icon.Check width={11} height={11} />
                        Attached
                      </Chip>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={attaching === r.id}
                        onClick={() => void attach(r)}
                      >
                        Attach
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!available.loading && !available.error && lastPageFull && (
              <div className="border-t border-ink-850 p-4 text-center">
                <Button
                  size="sm"
                  variant="ghost"
                  loading={loadingMore}
                  onClick={() => void loadMore()}
                >
                  Load more from GitHub
                </Button>
              </div>
            )}
          </div>

          {error && (
            <div className="space-y-3 border-t border-ink-750 p-4">
              <ErrorNote>{error}</ErrorNote>
              {errorCode === GITHUB_REAUTH && (
                <Button
                  size="sm"
                  loading={reconnecting}
                  onClick={() => void reconnectGithub()}
                >
                  <Icon.Github width={15} height={15} />
                  Reconnect GitHub
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
