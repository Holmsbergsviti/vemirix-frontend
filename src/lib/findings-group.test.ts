import { describe, expect, it } from "vitest";
import { groupFindings } from "@/lib/findings-group";
import type { Finding } from "@/lib/api/types";

const f = (id: string, severity: Finding["severity"], extra: Partial<Finding> = {}) =>
  ({
    id,
    severity,
    category: "sast",
    title: id,
    confidence: 0.9,
    file_path: null,
    arch_node_id: null,
    suppressed: false,
    ...extra,
  }) as Finding;

describe("groupFindings", () => {
  const list = [
    f("a", "low", { file_path: "app/a.py", arch_node_id: "svc:A" }),
    f("b", "critical", { file_path: "app/b.py", category: "secrets" }),
    f("c", "high", { file_path: "app/a.py", arch_node_id: "svc:A" }),
    f("d", "medium"),
  ];

  it("puts the worst severity first", () => {
    expect(groupFindings(list, "severity", {}).map((g) => g.key)).toEqual(["critical", "high", "medium", "low"]);
  });

  it("orders files by their worst finding and keeps no-file last", () => {
    const g = groupFindings(list, "file", {});
    expect(g.map((x) => x.label)).toEqual(["app/b.py", "app/a.py", "Not tied to one file"]);
    // Inside a group, worst first.
    expect(g[1].items.map((x) => x.id)).toEqual(["c", "a"]);
  });

  it("names components and keeps unmapped findings last", () => {
    const g = groupFindings(list, "component", { "svc:A": "InvoiceService" });
    expect(g.map((x) => x.label)).toEqual(["InvoiceService", "Not on the map"]);
  });
});
