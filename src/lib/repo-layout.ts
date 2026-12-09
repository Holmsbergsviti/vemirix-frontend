/**
 * How the repository list is laid out: pinned first, then named groups, then
 * the rest, each in the workspace's dragged order or a chosen sort.
 *
 * Pure functions, so the page stays about rendering and the rules are tested
 * (repo-layout.test.ts).
 */
import type { Repo } from "./api/types";
import { csvCell } from "./finding-export";

export type RepoSort = "custom" | "risk" | "name" | "scanned" | "findings";

export const SORT_LABELS: Record<RepoSort, string> = {
  custom: "My order",
  risk: "Highest risk",
  name: "Name",
  scanned: "Recently scanned",
  findings: "Most findings",
};

export type RepoFilter = "all" | "pinned" | "attention" | "never" | "scanning";

/** Section ids: "pinned", "group:<name>", or "rest". */
export interface RepoSection {
  id: string;
  /** null for the ungrouped remainder. */
  group: string | null;
  pinned: boolean;
  title: string;
  repos: Repo[];
}

export const PINNED = "pinned";
export const REST = "rest";
export const groupSection = (name: string) => `group:${name}`;

/** Pinned, then the dragged order, then by name: the API's own order. */
export function layoutOrder(a: Repo, b: Repo): number {
  return (
    Number(b.pinned) - Number(a.pinned) ||
    Number(a.position === null) - Number(b.position === null) ||
    (a.position ?? 0) - (b.position ?? 0) ||
    a.full_name.toLowerCase().localeCompare(b.full_name.toLowerCase())
  );
}

const score = (r: Repo) => r.latest_scan?.risk_score ?? -1;
const scannedAt = (r: Repo) => r.latest_scan?.created_at ?? "";

export function sortRepos(repos: Repo[], sort: RepoSort): Repo[] {
  const byName = (a: Repo, b: Repo) =>
    a.full_name.toLowerCase().localeCompare(b.full_name.toLowerCase());
  const list = [...repos];
  switch (sort) {
    case "custom":
      return list.sort(layoutOrder);
    case "name":
      return list.sort(byName);
    case "risk":
      return list.sort((a, b) => score(b) - score(a) || byName(a, b));
    case "scanned":
      return list.sort((a, b) => scannedAt(b).localeCompare(scannedAt(a)) || byName(a, b));
    case "findings":
      return list.sort(
        (a, b) =>
          (b.latest_scan?.critical_count ?? 0) - (a.latest_scan?.critical_count ?? 0) ||
          (b.latest_scan?.high_count ?? 0) - (a.latest_scan?.high_count ?? 0) ||
          (b.latest_scan?.findings_count ?? -1) - (a.latest_scan?.findings_count ?? -1) ||
          byName(a, b),
      );
  }
}

/** Needs someone: a critical or high finding open in the latest scan. */
export function needsAttention(r: Repo): boolean {
  const s = r.latest_scan;
  return !!s && (s.critical_count > 0 || s.high_count > 0);
}

export function matchesFilter(r: Repo, filter: RepoFilter, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (
    q &&
    !r.full_name.toLowerCase().includes(q) &&
    !(r.description ?? "").toLowerCase().includes(q) &&
    !(r.group ?? "").toLowerCase().includes(q)
  ) {
    return false;
  }
  switch (filter) {
    case "all":
      return true;
    case "pinned":
      return r.pinned;
    case "attention":
      return needsAttention(r);
    case "never":
      return !r.latest_scan;
    case "scanning":
      return r.scanning;
  }
}

/** Every group name in use, in the order groups are shown (first member's place). */
export function groupNames(repos: Repo[]): string[] {
  const seen: string[] = [];
  // Unpinned members decide where a group sits; pinned ones show under Pinned.
  const ordered = [...repos].sort(
    (a, b) => Number(a.pinned) - Number(b.pinned) || layoutOrder(a, b),
  );
  for (const r of ordered) {
    if (r.group && !seen.includes(r.group)) seen.push(r.group);
  }
  return seen;
}

/**
 * Split into sections. With `grouped` off there are just Pinned and the rest.
 * A pinned repository shows in Pinned only, whatever its group.
 */
export function buildSections(
  repos: Repo[],
  { sort, grouped }: { sort: RepoSort; grouped: boolean },
): RepoSection[] {
  const sorted = sortRepos(repos, sort);
  const sections: RepoSection[] = [];
  const pinned = sorted.filter((r) => r.pinned);
  if (pinned.length) {
    sections.push({ id: PINNED, group: null, pinned: true, title: "Pinned", repos: pinned });
  }
  const unpinned = sorted.filter((r) => !r.pinned);
  if (grouped) {
    for (const name of groupNames(repos)) {
      const members = unpinned.filter((r) => r.group === name);
      if (members.length) {
        sections.push({ id: groupSection(name), group: name, pinned: false, title: name, repos: members });
      }
    }
    const rest = unpinned.filter((r) => !r.group);
    if (rest.length) {
      sections.push({
        id: REST,
        group: null,
        pinned: false,
        title: sections.length ? "Other repositories" : "Repositories",
        repos: rest,
      });
    }
  } else if (unpinned.length) {
    sections.push({
      id: REST,
      group: null,
      pinned: false,
      title: pinned.length ? "Everything else" : "Repositories",
      repos: unpinned,
    });
  }
  return sections;
}

export interface MoveResult {
  /** Every repository id in its new order, for `PUT /repos/order`. */
  order: string[];
  /** Pin or group change the move implies, or null for a plain reorder. */
  patch: { pinned?: boolean; group?: string | null } | null;
}

/**
 * Drop `dragId` into `targetSection`, before `beforeId` (or at its end when
 * null). Dropping into Pinned pins; dropping out of Pinned unpins; dropping
 * into a group files it there, and into the rest ungroups it (when grouped).
 */
export function moveRepo(
  sections: RepoSection[],
  dragId: string,
  targetSectionId: string,
  beforeId: string | null,
  grouped: boolean,
): MoveResult | null {
  const all = sections.flatMap((s) => s.repos);
  const dragged = all.find((r) => r.id === dragId);
  const target = sections.find((s) => s.id === targetSectionId);
  if (!dragged || !target || beforeId === dragId) return null;

  const lists = sections.map((s) => ({ id: s.id, ids: s.repos.map((r) => r.id).filter((id) => id !== dragId) }));
  const dest = lists.find((l) => l.id === targetSectionId)!;
  const at = beforeId ? dest.ids.indexOf(beforeId) : -1;
  if (at >= 0) dest.ids.splice(at, 0, dragId);
  else dest.ids.push(dragId);
  const order = lists.flatMap((l) => l.ids);

  const patch: MoveResult["patch"] = {};
  if (target.pinned !== dragged.pinned) patch.pinned = target.pinned;
  if (!target.pinned && grouped && (target.group ?? null) !== (dragged.group ?? null)) {
    patch.group = target.group;
  }
  const unchanged =
    !Object.keys(patch).length && order.join() === all.map((r) => r.id).join();
  if (unchanged) return null;
  return { order, patch: Object.keys(patch).length ? patch : null };
}

/** Move one step up or down inside its own section (keyboard reordering). */
export function nudgeRepo(
  sections: RepoSection[],
  id: string,
  delta: -1 | 1,
): string[] | null {
  const section = sections.find((s) => s.repos.some((r) => r.id === id));
  if (!section) return null;
  const ids = section.repos.map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + delta;
  if (j < 0 || j >= ids.length) return null;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  return sections.flatMap((s) => (s.id === section.id ? ids : s.repos.map((r) => r.id)));
}

/** Apply an order + patch locally, so the list moves before the API answers. */
export function applyMove(repos: Repo[], dragId: string, result: MoveResult): Repo[] {
  const index = new Map(result.order.map((id, i) => [id, i]));
  return repos.map((r) => ({
    ...r,
    position: index.get(r.id) ?? null,
    ...(r.id === dragId && result.patch ? result.patch : {}),
  }));
}

/** The repository list as a spreadsheet: for a status report or an audit. */
export function reposToCsv(repos: Repo[]): string {
  const head = [
    "repository", "group", "pinned", "visibility", "default_branch", "risk_score",
    "critical", "high", "medium", "low", "last_scanned", "deployed_url",
  ].join(",");
  const rows = repos.map((r) => {
    const s = r.latest_scan;
    return [
      r.full_name, r.group, r.pinned ? "yes" : "no", r.is_private ? "private" : "public",
      r.default_branch, s?.risk_score, s?.critical_count, s?.high_count, s?.medium_count,
      s?.low_count, s?.created_at, r.deployed_url,
    ].map(csvCell).join(",");
  });
  return [head, ...rows].join("\r\n") + "\r\n";
}
