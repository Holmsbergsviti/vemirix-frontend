import { describe, expect, it } from "vitest";
import type { Finding } from "./api/types";
import { countBy, EMPTY_FILTER, filterInbox, sortInbox, type InboxItem } from "./workspace-findings";

const item = (id: string, severity: Finding["severity"], extra: Partial<Finding> = {}, repo = "acme/api"): InboxItem => ({
  finding: {
    id, severity, category: "sast", confidence: 0.75, title: `Issue ${id}`, description: "",
    file_path: "app/x.py", ...extra,
  } as Finding,
  repoId: repo, repoName: repo, scanId: "s",
});

describe("workspace findings inbox", () => {
  const items = [
    item("a", "low"),
    item("b", "critical", { category: "secrets", title: "Stripe key" }, "acme/billing"),
    item("c", "high", { cve_id: "CVE-2024-1" }),
    item("d", "high", { confidence: 0.95 }),
  ];

  it("sorts worst and most confident first", () => {
    expect(sortInbox(items).map((i) => i.finding.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("filters by severity, type, repository and text", () => {
    expect(filterInbox(items, { ...EMPTY_FILTER, severities: ["high"] })).toHaveLength(2);
    expect(filterInbox(items, { ...EMPTY_FILTER, category: "secrets" }).map((i) => i.finding.id)).toEqual(["b"]);
    expect(filterInbox(items, { ...EMPTY_FILTER, repoId: "acme/billing" })).toHaveLength(1);
    expect(filterInbox(items, { ...EMPTY_FILTER, query: "cve-2024" }).map((i) => i.finding.id)).toEqual(["c"]);
    expect(filterInbox(items, { ...EMPTY_FILTER, query: "BILLING" })).toHaveLength(1);
  });

  it("counts", () => {
    expect(countBy(items, (i) => i.finding.severity)).toEqual({ low: 1, critical: 1, high: 2 });
  });
});
