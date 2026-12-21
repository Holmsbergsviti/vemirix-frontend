/**
 * Finding workflow: who owns a finding and how far along it is. Pure helpers
 * so lists, the inbox and the detail agree on labels and filters.
 */
import type { Finding, FindingStatus } from "./api/types";

export const STATUSES: FindingStatus[] = ["open", "in_progress", "fixed"];

export const STATUS_LABEL: Record<FindingStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  fixed: "Fixed",
};

/** Older API responses have no status: read as open. */
export function statusOf(f: Finding): FindingStatus {
  return f.status ?? "open";
}

/** "all", "mine", "unassigned", or one status. */
export type WorkflowFilter = "all" | "mine" | "unassigned" | FindingStatus;

export const WORKFLOW_FILTERS: { value: WorkflowFilter; label: string }[] = [
  { value: "all", label: "Anyone, any status" },
  { value: "mine", label: "Assigned to me" },
  { value: "unassigned", label: "Unassigned" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "fixed", label: "Fixed" },
];

export function matchesWorkflow(f: Finding, filter: WorkflowFilter, meId: string | null): boolean {
  switch (filter) {
    case "all":
      return true;
    case "mine":
      return !!meId && f.assignee?.id === meId;
    case "unassigned":
      return !f.assignee;
    default:
      return statusOf(f) === filter;
  }
}

/** "Maya Osei" -> "MO"; "you@example.com" -> "YO". */
export function initials(name: string): string {
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}
