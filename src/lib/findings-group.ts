/**
 * How the scan page's Findings tab groups the list (findings-workbench.tsx).
 */
import type { Category, Finding, Severity } from "@/lib/api/types";
import { CATEGORY_LABELS, SEVERITY_ORDER } from "@/lib/severity";

export type GroupBy = "severity" | "file" | "type" | "component";
export type SeverityFilter = Severity | "all";

export const GROUP_BY: readonly GroupBy[] = ["severity", "file", "type", "component"];

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};

export type Group = { key: string; label: string; mono?: boolean; severity?: Severity; items: Finding[] };

export const bySeverity = (a: Finding, b: Finding) =>
  SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.confidence - a.confidence;

/** Split the list into the groups the reader picked, worst group first. */
export function groupFindings(
  list: Finding[],
  by: GroupBy,
  componentNames: Record<string, string>,
): Group[] {
  const groups = new Map<string, Group>();
  const add = (key: string, make: () => Omit<Group, "items">, f: Finding) => {
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { ...make(), items: [] }));
    g.items.push(f);
  };
  for (const f of list) {
    if (by === "severity") add(f.severity, () => ({ key: f.severity, label: SEVERITY_LABEL[f.severity], severity: f.severity }), f);
    else if (by === "file")
      add(f.file_path ?? "", () => ({ key: f.file_path ?? "", label: f.file_path ?? "Not tied to one file", mono: !!f.file_path }), f);
    else if (by === "type") add(f.category, () => ({ key: f.category, label: CATEGORY_LABELS[f.category as Category] ?? f.category }), f);
    else {
      const id = f.arch_node_id ?? "";
      add(id, () => ({ key: id, label: id ? (componentNames[id] ?? id) : "Not on the map" }), f);
    }
  }
  const out = [...groups.values()];
  for (const g of out) g.items.sort(bySeverity);
  const worst = (g: Group) => Math.min(...g.items.map((f) => SEVERITY_ORDER[f.severity]));
  out.sort((a, b) => {
    // "Not tied to a file / not on the map" goes last; the rest worst first.
    if (!a.key !== !b.key) return a.key ? -1 : 1;
    return worst(a) - worst(b) || b.items.length - a.items.length || a.label.localeCompare(b.label);
  });
  return out;
}

