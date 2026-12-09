/**
 * The workspace-wide findings inbox: every open finding of every repository's
 * latest scan, in one list. Pure helpers (filtering, sorting, counting) so the
 * page stays about rendering.
 */
import type { Category, Finding, Severity } from "./api/types";
import { SEVERITY_ORDER } from "./severity";

export interface InboxItem {
  finding: Finding;
  repoId: string;
  repoName: string;
  scanId: string;
}

export interface InboxFilter {
  query: string;
  severities: Severity[]; // empty = all
  category: Category | "all";
  repoId: string | "all";
}

export const EMPTY_FILTER: InboxFilter = { query: "", severities: [], category: "all", repoId: "all" };

export function filterInbox(items: InboxItem[], f: InboxFilter): InboxItem[] {
  const q = f.query.trim().toLowerCase();
  return items.filter(({ finding: x, repoId, repoName }) => {
    if (f.severities.length && !f.severities.includes(x.severity)) return false;
    if (f.category !== "all" && x.category !== f.category) return false;
    if (f.repoId !== "all" && repoId !== f.repoId) return false;
    if (!q) return true;
    return (
      x.title.toLowerCase().includes(q) ||
      repoName.toLowerCase().includes(q) ||
      (x.file_path ?? "").toLowerCase().includes(q) ||
      (x.cve_id ?? "").toLowerCase().includes(q)
    );
  });
}

/** Worst first; then most confident; then by repository and path for a stable list. */
export function sortInbox(items: InboxItem[]): InboxItem[] {
  return [...items].sort(
    (a, b) =>
      SEVERITY_ORDER[a.finding.severity] - SEVERITY_ORDER[b.finding.severity] ||
      b.finding.confidence - a.finding.confidence ||
      a.repoName.localeCompare(b.repoName) ||
      (a.finding.file_path ?? "").localeCompare(b.finding.file_path ?? ""),
  );
}

export function countBy<K extends string>(items: InboxItem[], key: (i: InboxItem) => K): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = {};
  for (const i of items) {
    const k = key(i);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}
