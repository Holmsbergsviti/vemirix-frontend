import type { Finding, FixAttempt } from "@/lib/api/types";

/** The kinds of finding a code edit can fix; the backend enforces the same list. */
const FIXABLE = new Set<Finding["category"]>(["sast", "configuration", "logic"]);

/**
 * Whether "Fix with AI" applies to a finding at all. Leaked keys need
 * rotating and old packages need upgrading, so neither is a code edit.
 */
export function canFixWithAi(finding: Finding): boolean {
  return (
    FIXABLE.has(finding.category) &&
    !!finding.file_path &&
    !!finding.line_start &&
    !finding.commit_sha &&
    !finding.suppressed
  );
}

export function isFixActive(fix: FixAttempt): boolean {
  return fix.status === "queued" || fix.status === "running";
}

/** The newest attempt for a finding, from a list that is newest first. */
export function latestFix(fixes: FixAttempt[] | null, findingId: string): FixAttempt | null {
  return fixes?.find((f) => f.finding_id === findingId) ?? null;
}

export type DiffLineKind = "add" | "remove" | "hunk" | "file" | "context";

/** How to colour one line of a unified diff. */
export function diffLineKind(line: string): DiffLineKind {
  if (line.startsWith("+++ ") || line.startsWith("--- ")) return "file";
  if (line.startsWith("@@")) return "hunk";
  if (line.startsWith("+")) return "add";
  if (line.startsWith("-")) return "remove";
  return "context";
}
