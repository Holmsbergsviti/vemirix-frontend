"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/app/shell";
import { Sparkline } from "@/components/app/sparkline";
import { RiskBar } from "@/components/app/risk-gauge";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorNote,
  SearchInput,
  Segmented,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { cx, relativeTime } from "@/lib/format";
import {
  ApiError,
  GITHUB_REAUTH,
  type GithubRepo,
  type Repo,
  type RepoLayoutPatch,
} from "@/lib/api/types";
import { rememberReturnTo } from "@/lib/return-to";
import {
  applyMove,
  buildSections,
  groupNames,
  matchesFilter,
  moveRepo,
  needsAttention,
  nudgeRepo,
  type RepoFilter,
  type RepoSection,
  type RepoSort,
  reposToCsv,
  SORT_LABELS,
} from "@/lib/repo-layout";
import { downloadText } from "@/lib/finding-export";
import { announceReposChanged, useStoredState } from "@/lib/use-stored-state";

const SORTS = Object.keys(SORT_LABELS) as RepoSort[];

export default function ReposPage() {
  const { workspace } = useSession();
  const wsId = workspace?.id;
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RepoFilter>("all");
  const [sort, setSort] = useStoredState<RepoSort>("vemirix.repos.sort", "custom");
  const [grouped, setGrouped] = useStoredState<boolean>("vemirix.repos.grouped", true);
  const [collapsed, setCollapsed] = useStoredState<string[]>("vemirix.repos.collapsed", []);
  const [connectOpen, setConnectOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [groupDialog, setGroupDialog] = useState<
    { mode: "move"; ids: string[] } | { mode: "rename"; from: string } | null
  >(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const repos = useAsync(() => api.repos.list(wsId!), [wsId], { enabled: !!wsId });
  // A local copy, so a drag or a pin moves the row at once and the API's
  // answer (or a reload on failure) settles it.
  const [list, setList] = useState<Repo[]>([]);
  useEffect(() => {
    if (repos.data) setList(repos.data);
  }, [repos.data]);

  // Poll while something is scanning, so the row's score lands without a reload.
  const anyScanning = list.some((r) => r.scanning);
  const reloadRepos = repos.reload;
  useEffect(() => {
    if (!anyScanning) return;
    const t = setInterval(() => reloadRepos(), 5000);
    return () => clearInterval(t);
  }, [anyScanning, reloadRepos]);

  const visible = useMemo(
    () => list.filter((r) => matchesFilter(r, filter, query)),
    [list, filter, query],
  );
  const sections = useMemo(
    () => buildSections(visible, { sort, grouped }),
    [visible, sort, grouped],
  );
  const groups = useMemo(() => groupNames(list), [list]);
  // Dragging writes the whole order, so only offer it on the full, unsorted list.
  const canDrag = sort === "custom" && filter === "all" && !query.trim();

  const counts = useMemo(
    () => ({
      all: list.length,
      pinned: list.filter((r) => r.pinned).length,
      attention: list.filter(needsAttention).length,
      never: list.filter((r) => !r.latest_scan).length,
      scanning: list.filter((r) => r.scanning).length,
    }),
    [list],
  );

  const run = useCallback(
    async (label: string, fn: () => Promise<Repo[] | Repo | void>) => {
      setBusy(label);
      setError(null);
      try {
        const out = await fn();
        if (Array.isArray(out)) setList(out);
        else if (out) setList((l) => l.map((r) => (r.id === out.id ? { ...r, ...out, latest_scan: r.latest_scan, scanning: r.scanning } : r)));
        announceReposChanged();
      } catch (e) {
        setError(e instanceof Error ? e.message : "That change did not save");
        repos.reload();
      } finally {
        setBusy(null);
      }
    },
    [repos],
  );

  function patch(ids: string[], change: RepoLayoutPatch) {
    setList((l) => l.map((r) => (ids.includes(r.id) ? { ...r, ...change } : r)));
    return run("patch", () =>
      ids.length === 1
        ? api.repos.update(wsId!, ids[0], change)
        : api.repos.updateMany(wsId!, ids, change),
    );
  }

  function saveOrder(order: string[]) {
    const index = new Map(order.map((id, i) => [id, i]));
    setList((l) => l.map((r) => ({ ...r, position: index.get(r.id) ?? null })));
    return run("order", () => api.repos.reorder(wsId!, order));
  }

  function drop(dragId: string, sectionId: string, beforeId: string | null) {
    const result = moveRepo(sections, dragId, sectionId, beforeId, grouped);
    if (!result) return;
    setList((l) => applyMove(l, dragId, result));
    void run("order", async () => {
      if (result.patch) await api.repos.update(wsId!, dragId, result.patch);
      return api.repos.reorder(wsId!, result.order);
    });
  }

  function nudge(id: string, delta: -1 | 1) {
    const order = nudgeRepo(sections, id, delta);
    if (order) void saveOrder(order);
  }

  async function scan(ids: string[]) {
    setBusy("scan");
    setError(null);
    let started = 0;
    const failed: string[] = [];
    for (const id of ids) {
      try {
        await api.scans.create(id);
        started += 1;
      } catch (e) {
        const name = list.find((r) => r.id === id)?.name ?? id;
        failed.push(`${name}: ${e instanceof Error ? e.message : "could not start"}`);
      }
    }
    setBusy(null);
    setNotice(
      started ? `Started ${started} scan${started === 1 ? "" : "s"}.` : null,
    );
    if (failed.length) setError(failed.join(" · "));
    repos.reload();
    announceReposChanged();
  }

  async function ungroup(name: string) {
    const ids = list.filter((r) => r.group === name).map((r) => r.id);
    const ok = await confirm({
      title: `Ungroup "${name}"?`,
      message: `Its ${ids.length} repositories move to Other repositories. Nothing is detached.`,
      confirmLabel: "Ungroup",
    });
    if (ok) void patch(ids, { group: null });
  }

  function toggleSelected(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleCollapsed(id: string) {
    setCollapsed(collapsed.includes(id) ? collapsed.filter((c) => c !== id) : [...collapsed, id]);
  }

  const selectedIds = [...selected].filter((id) => list.some((r) => r.id === id));

  return (
    <>
      <PageHeader
        title="Repositories"
        action={
          <Button onClick={() => setConnectOpen(true)}>
            <Icon.Plus width={16} height={16} />
            Connect repository
          </Button>
        }
      />

      <div className="space-y-5 px-5 py-6 sm:px-8">
        {(repos.error || error) && <ErrorNote>{repos.error ?? error}</ErrorNote>}
        {notice && (
          <p role="status" className="text-[12.5px] text-[var(--color-sev-pass)]">
            {notice}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Filter by name, description or group"
            className="w-full max-w-xs"
          />
          <Segmented<RepoFilter>
            ariaLabel="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: counts.all },
              { value: "pinned", label: "Pinned", count: counts.pinned },
              { value: "attention", label: "Needs attention", count: counts.attention },
              { value: "never", label: "Never scanned", count: counts.never },
              ...(counts.scanning ? [{ value: "scanning" as const, label: "Scanning", count: counts.scanning }] : []),
            ]}
          />
          <div className="ml-auto flex items-center gap-2">
            {list.length > 0 && (
              <button
                onClick={() => downloadText("vemirix-repositories.csv", reposToCsv(visible), "text/csv;charset=utf-8")}
                title="Download the repositories shown as CSV"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] text-fog-400 hover:text-fog-200"
              >
                <Icon.Download width={13} height={13} />
                CSV
              </button>
            )}
            <label className="flex items-center gap-1.5 text-[12.5px] text-fog-400">
              <input
                type="checkbox"
                checked={grouped}
                onChange={(e) => setGrouped(e.target.checked)}
                className="accent-[var(--color-iris-500)]"
              />
              Groups
            </label>
            <label className="flex items-center gap-1.5 text-[12.5px] text-fog-400">
              Sort
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as RepoSort)}
                aria-label="Sort repositories"
                className="h-8 rounded-lg border border-ink-700 bg-ink-850 px-2 text-[12.5px] text-fog-200 focus:border-iris-500 focus:outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {SORT_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {list.length > 1 && canDrag && (
          <p className="text-[12px] text-fog-500">
            Drag rows by the handle to reorder, or onto a group to file them there. Alt+↑/↓ moves the focused row.
          </p>
        )}

        {repos.loading && !repos.data ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[70px]" />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Icon.Repo />}
            title={list.length ? "Nothing matches that filter" : "No repositories yet"}
            body={list.length ? undefined : "Connect a GitHub repository to run your first scan."}
            action={
              list.length ? (
                <Button size="sm" variant="secondary" onClick={() => { setQuery(""); setFilter("all"); }}>
                  Clear filters
                </Button>
              ) : (
                <Button size="sm" onClick={() => setConnectOpen(true)}>
                  Connect repository
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-6">
            {sections.map((section) => (
              <SectionBlock
                key={section.id}
                section={section}
                showHeader={sections.length > 1 || section.pinned || !!section.group}
                collapsed={collapsed.includes(section.id)}
                onToggle={() => toggleCollapsed(section.id)}
                canDrag={canDrag}
                onDrop={drop}
                onRename={section.group ? () => setGroupDialog({ mode: "rename", from: section.group! }) : undefined}
                onUngroup={section.group ? () => void ungroup(section.group!) : undefined}
                onScanAll={() => void scan(section.repos.map((r) => r.id))}
                renderRow={(r, index) => (
                  <RepoRow
                    key={r.id}
                    repo={r}
                    index={index}
                    total={section.repos.length}
                    showGroup={!grouped || section.pinned}
                    canDrag={canDrag}
                    selected={selected.has(r.id)}
                    onSelect={() => toggleSelected(r.id)}
                    onPin={() => void patch([r.id], { pinned: !r.pinned })}
                    onNudge={(d) => nudge(r.id, d)}
                    onMoveToGroup={() => setGroupDialog({ mode: "move", ids: [r.id] })}
                    onUngroup={r.group ? () => void patch([r.id], { group: null }) : undefined}
                    onScan={() => void scan([r.id])}
                    onDropBefore={(dragId) => drop(dragId, section.id, r.id)}
                  />
                )}
              />
            ))}
          </div>
        )}
      </div>

      {selectedIds.length > 0 && (
        <div className="sticky bottom-4 z-30 mx-auto flex w-fit flex-wrap items-center gap-2 rounded-xl border border-ink-700 bg-ink-900/95 px-3 py-2 shadow-2xl backdrop-blur">
          <span className="px-1 text-[12.5px] text-fog-300">{selectedIds.length} selected</span>
          <Button size="sm" variant="secondary" loading={busy === "scan"} onClick={() => void scan(selectedIds)}>
            <Icon.Scan width={14} height={14} /> Scan
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void patch(selectedIds, { pinned: true })}>
            <Icon.Pin width={14} height={14} /> Pin
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void patch(selectedIds, { pinned: false })}>
            Unpin
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setGroupDialog({ mode: "move", ids: selectedIds })}>
            <Icon.Folder width={14} height={14} /> Move to group
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {groupDialog && (
        <GroupDialog
          title={groupDialog.mode === "rename" ? `Rename "${groupDialog.from}"` : "Move to group"}
          initial={groupDialog.mode === "rename" ? groupDialog.from : ""}
          groups={groupDialog.mode === "rename" ? [] : groups}
          submitLabel={groupDialog.mode === "rename" ? "Rename" : "Move"}
          onClose={() => setGroupDialog(null)}
          onSubmit={(name) => {
            const ids =
              groupDialog.mode === "rename"
                ? list.filter((r) => r.group === groupDialog.from).map((r) => r.id)
                : groupDialog.ids;
            setGroupDialog(null);
            setSelected(new Set());
            if (ids.length) void patch(ids, { group: name });
          }}
        />
      )}

      {connectOpen && wsId && (
        <ConnectDialog
          workspaceId={wsId}
          attached={new Set(list.map((r) => r.github_repo_id))}
          onClose={() => setConnectOpen(false)}
          onAttached={() => {
            setConnectOpen(false);
            repos.reload();
            announceReposChanged();
          }}
        />
      )}
    </>
  );
}

// ── Sections and rows ──────────────────────────────────────────────────────

const DRAG_TYPE = "application/x-vemirix-repo";

function worstTone(repos: Repo[]): string | null {
  if (repos.some((r) => (r.latest_scan?.critical_count ?? 0) > 0)) return "var(--color-sev-critical)";
  if (repos.some((r) => (r.latest_scan?.high_count ?? 0) > 0)) return "var(--color-sev-high)";
  return null;
}

function SectionBlock({
  section,
  showHeader,
  collapsed,
  onToggle,
  canDrag,
  onDrop,
  onRename,
  onUngroup,
  onScanAll,
  renderRow,
}: {
  section: RepoSection;
  showHeader: boolean;
  collapsed: boolean;
  onToggle: () => void;
  canDrag: boolean;
  onDrop: (dragId: string, sectionId: string, beforeId: string | null) => void;
  onRename?: () => void;
  onUngroup?: () => void;
  onScanAll: () => void;
  renderRow: (r: Repo, index: number) => React.ReactNode;
}) {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const clear = () => setOver(false);
    document.addEventListener("dragend", clear);
    return () => document.removeEventListener("dragend", clear);
  }, []);
  const tone = worstTone(section.repos);
  const criticals = section.repos.reduce((n, r) => n + (r.latest_scan?.critical_count ?? 0), 0);

  return (
    <section
      aria-label={section.title}
      onDragOver={(e) => {
        if (!canDrag || !e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        // A row inside took the drop (before itself); nothing left to do.
        if (e.defaultPrevented) return;
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (id) {
          e.preventDefault();
          onDrop(id, section.id, null);
        }
      }}
      className={cx(
        "rounded-[var(--radius-card)] transition-colors",
        over && "bg-iris-500/5 ring-1 ring-iris-500/40",
      )}
    >
      {showHeader && (
        <div className="mb-2 flex items-center gap-2 px-1">
          <button
            onClick={onToggle}
            aria-expanded={!collapsed}
            className="flex min-w-0 items-center gap-2 rounded-md py-1 text-[11.5px] font-medium uppercase tracking-wider text-fog-400 hover:text-fog-200"
          >
            <Icon.ChevronDown
              width={13}
              height={13}
              className={cx("transition-transform", collapsed && "-rotate-90")}
            />
            {section.pinned ? <Icon.Pin width={13} height={13} /> : section.group ? <Icon.Folder width={13} height={13} /> : null}
            <span className="truncate">{section.title}</span>
            <span className="tabular-nums text-fog-500">{section.repos.length}</span>
            {tone && (
              <span
                className="size-1.5 rounded-full"
                style={{ background: tone }}
                title={criticals ? `${criticals} critical open` : "High findings open"}
              />
            )}
          </button>
          <div className="ml-auto flex items-center gap-1">
            <Menu
              label={`${section.title} actions`}
              items={[
                { label: `Scan all ${section.repos.length}`, onClick: onScanAll },
                ...(onRename ? [{ label: "Rename group", onClick: onRename }] : []),
                ...(onUngroup ? [{ label: "Ungroup", onClick: onUngroup }] : []),
              ]}
            />
          </div>
        </div>
      )}
      {!collapsed && <ul className="space-y-2">{section.repos.map(renderRow)}</ul>}
      {collapsed && over && (
        <p className="rounded-lg border border-dashed border-iris-500/50 px-4 py-3 text-[12px] text-iris-300">
          Drop to move into {section.title}
        </p>
      )}
    </section>
  );
}

function RepoRow({
  repo: r,
  index,
  total,
  showGroup,
  canDrag,
  selected,
  onSelect,
  onPin,
  onNudge,
  onMoveToGroup,
  onUngroup,
  onScan,
  onDropBefore,
}: {
  repo: Repo;
  index: number;
  total: number;
  showGroup: boolean;
  canDrag: boolean;
  selected: boolean;
  onSelect: () => void;
  onPin: () => void;
  onNudge: (delta: -1 | 1) => void;
  onMoveToGroup: () => void;
  onUngroup?: () => void;
  onScan: () => void;
  onDropBefore: (dragId: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const latest = r.latest_scan;

  return (
    <li
      draggable={canDrag}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, r.id);
        e.dataTransfer.effectAllowed = "move";
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      onDragOver={(e) => {
        if (!canDrag || !e.dataTransfer.types.includes(DRAG_TYPE)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (!id) return;
        e.preventDefault();
        onDropBefore(id);
      }}
      className={cx(
        "group relative flex items-center gap-3 rounded-[var(--radius-card)] border bg-ink-900/70 py-3 pl-2 pr-3 transition-colors sm:pr-4",
        selected ? "border-iris-500/60" : "border-ink-750 hover:border-ink-700",
        dragging && "opacity-40",
        over && "before:absolute before:-top-[5px] before:left-2 before:right-2 before:h-0.5 before:rounded-full before:bg-iris-400",
      )}
    >
      <div className="flex items-center gap-1">
        <input
          type="checkbox"
          checked={selected}
          onChange={onSelect}
          aria-label={`Select ${r.full_name}`}
          className="ml-1 accent-[var(--color-iris-500)]"
        />
        {canDrag && (
          <button
            type="button"
            aria-label={`Reorder ${r.full_name} (Alt+Up or Alt+Down)`}
            title="Drag to reorder · Alt+↑/↓"
            onKeyDown={(e) => {
              if (!e.altKey) return;
              if (e.key === "ArrowUp" && index > 0) {
                e.preventDefault();
                onNudge(-1);
              } else if (e.key === "ArrowDown" && index < total - 1) {
                e.preventDefault();
                onNudge(1);
              }
            }}
            className="cursor-grab rounded p-1 text-ink-600 hover:text-fog-400 focus-visible:text-fog-200 active:cursor-grabbing"
          >
            <Icon.Grip width={15} height={15} />
          </button>
        )}
      </div>

      <Link
        href={`/app/repos/${r.id}`}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-4 rounded-md focus-visible:outline-none"
        draggable={false}
      >
        <span className="hidden size-9 shrink-0 items-center justify-center rounded-lg bg-ink-800 text-fog-400 sm:flex">
          <Icon.Repo width={17} height={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-[14px] font-medium text-fog-100 group-hover:text-white">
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
            {showGroup && r.group && (
              <Chip>
                <Icon.Folder width={10} height={10} />
                {r.group}
              </Chip>
            )}
            {r.scan_schedule !== "off" && (
              <Chip>
                <Icon.Clock width={10} height={10} />
                {r.scan_schedule === "daily" ? "Daily" : "Weekly"}
              </Chip>
            )}
            {r.scanning && (
              <Chip>
                <span className="size-1.5 animate-pulse rounded-full bg-iris-400" />
                Scanning
              </Chip>
            )}
          </div>
          <p className="mt-1 truncate text-[12px] text-fog-500">
            {r.description ?? `Default branch: ${r.default_branch}`}
          </p>
        </div>
        <div className="text-right">
          {latest ? (
            <div className="flex items-center justify-end gap-3">
              <span className="hidden lg:block">
                <Sparkline points={r.trend} />
              </span>
              <RiskBar score={latest.risk_score} counts={latest} />
              <span className="hidden text-[11px] text-fog-500 md:inline">
                {relativeTime(latest.created_at)}
              </span>
            </div>
          ) : (
            <span className="text-[12.5px] text-fog-500">never scanned</span>
          )}
        </div>
      </Link>

      <button
        type="button"
        onClick={onPin}
        aria-pressed={r.pinned}
        aria-label={r.pinned ? `Unpin ${r.full_name}` : `Pin ${r.full_name}`}
        title={r.pinned ? "Unpin" : "Pin to top"}
        className={cx(
          "rounded-md p-1.5 transition-colors",
          r.pinned
            ? "text-iris-300 hover:text-iris-200"
            : "text-ink-600 opacity-0 hover:text-fog-300 focus-visible:opacity-100 group-hover:opacity-100",
        )}
      >
        <Icon.Pin width={15} height={15} />
      </button>
      <Menu
        label={`${r.full_name} actions`}
        items={[
          { label: "Scan now", onClick: onScan },
          { label: r.pinned ? "Unpin" : "Pin to top", onClick: onPin },
          { label: r.group ? "Move to another group" : "Add to group", onClick: onMoveToGroup },
          ...(onUngroup ? [{ label: "Remove from group", onClick: onUngroup }] : []),
          ...(canDrag && index > 0 ? [{ label: "Move up", onClick: () => onNudge(-1) }] : []),
          ...(canDrag && index < total - 1 ? [{ label: "Move down", onClick: () => onNudge(1) }] : []),
        ]}
      />
    </li>
  );
}

/** A small "⋯" menu. Closes on a pick, a click outside, or Escape. */
function Menu({ label, items }: { label: string; items: { label: string; onClick: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
      >
        <Icon.More width={16} height={16} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-1 min-w-[190px] overflow-hidden rounded-lg border border-ink-700 bg-ink-900 py-1 shadow-2xl"
        >
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false);
                it.onClick();
              }}
              className="block w-full px-3 py-1.5 text-left text-[13px] text-fog-200 hover:bg-ink-800"
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Pick an existing group or type a new name. */
function GroupDialog({
  title,
  initial,
  groups,
  submitLabel,
  onClose,
  onSubmit,
}: {
  title: string;
  initial: string;
  groups: string[];
  submitLabel: string;
  onClose: () => void;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const clean = name.trim().replace(/\s+/g, " ");
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <Card className="w-full max-w-sm bg-ink-900">
        <form
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault();
            if (clean) onSubmit(clean);
          }}
          className="space-y-4 p-5"
        >
          <h2 className="text-[15px] font-semibold text-fog-100">{title}</h2>
          {groups.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => onSubmit(g)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-850 px-2.5 py-1 text-[12.5px] text-fog-200 hover:border-iris-500/60"
                >
                  <Icon.Folder width={12} height={12} />
                  {g}
                </button>
              ))}
            </div>
          )}
          <input
            autoFocus
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
            placeholder={groups.length ? "Or a new group name" : "Group name, e.g. Payments"}
            aria-label="Group name"
            className="h-9 w-full rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 placeholder:text-fog-500 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!clean}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </Card>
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
