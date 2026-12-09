/**
 * What the scan page's architecture map shows (components/app/architecture-map.tsx).
 */
import type { ArchLensFinding, ArchLensModel, Finding, Severity } from "@/lib/api/types";

// Vemirix severity -> the viewer's three levels. Notes (info) are listed in the
// viewer's Findings tab but not counted on the map's badges.
const MAP_SEVERITY: Record<Severity, ArchLensFinding["severity"]> = {
  critical: "error",
  high: "error",
  medium: "warn",
  low: "warn",
  info: "info",
};

export const isComponent = (id: string) => id.includes(":");
const key = (file: string | null | undefined, line: number | null | undefined, title: string) =>
  `${file ?? ""}|${line ?? ""}|${title}`;

/**
 * The model the viewer shows: ArchLens's logic findings that are still open
 * in Vemirix (dismissed ones and ArchLens's notes drop out), plus every other
 * open finding as a security finding on its component or service.
 */
export function mapModel(model: ArchLensModel, findings: Finding[]): ArchLensModel {
  const m = structuredClone(model);
  const open = findings.filter((f) => !f.suppressed);
  const openLogic = new Set(
    open.filter((f) => f.category === "logic").map((f) => key(f.file_path, f.line_start, f.title)),
  );
  const logic = (m.findings ?? []).filter((f) => openLogic.has(key(f.file, f.line, f.title)));
  const security: ArchLensFinding[] = open
    .filter((f) => f.category !== "logic" && f.arch_node_id)
    .map((f) => {
      const id = f.arch_node_id as string;
      return {
        id: `vx-${f.id}`,
        rule: `vemirix-${f.category}`,
        kind: "security",
        source: "Vemirix",
        category: f.category,
        severity: MAP_SEVERITY[f.severity],
        title: f.title,
        message: f.description.split("\n")[0],
        ...(isComponent(id) ? { node: id } : { service: id }),
        file: f.file_path ?? undefined,
        line: f.line_start,
      };
    });
  m.findings = [...security, ...logic];
  return m;
}

