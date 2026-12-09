import { describe, expect, it } from "vitest";
import { mapModel } from "./architecture";
import type { ArchLensModel, Finding } from "./api/types";
import demo from "./api/demo-architecture.json";
import { demoFindings } from "./api/mock";

function finding(over: Partial<Finding>): Finding {
  return {
    id: "x", category: "sast", severity: "high", confidence: 0.95, title: "t", description: "first line\nmore",
    file_path: "app/a.py", line_start: 3, line_end: 3, evidence: null, remediation: null, cve_id: null,
    cvss_score: null, ai_explanation: null, ai_fix_step: null, fingerprint: "f", ...over,
  };
}

const model: ArchLensModel = {
  meta: { mode: "single" },
  services: [{ id: "api", root: "" }],
  nodes: [{ id: "api:Wallet", service: "api", category: "component", file: "app/wallet.py" }],
  findings: [
    { rule: "lost-update", severity: "warn", title: "Race", message: "m", node: "api:Wallet", file: "app/wallet.py", line: 9 },
    { rule: "dead-branch", severity: "error", title: "Dead", message: "m", node: "api:Wallet", file: "app/wallet.py", line: 20 },
    { rule: "query-in-loop", severity: "info", title: "N+1", message: "m", node: "api:Wallet", file: "app/wallet.py", line: 30 },
  ],
};

describe("mapModel", () => {
  it("keeps only the logic findings still open in Vemirix", () => {
    const m = mapModel(model, [
      finding({ id: "1", category: "logic", title: "Race", file_path: "app/wallet.py", line_start: 9, arch_node_id: "api:Wallet" }),
      finding({ id: "2", category: "logic", title: "Dead", file_path: "app/wallet.py", line_start: 20, arch_node_id: "api:Wallet", suppressed: true }),
    ]);
    expect(m.findings?.map((f) => f.title)).toEqual(["Race"]);
    // The stored model is not changed.
    expect(model.findings).toHaveLength(3);
  });

  it("puts security findings on their component, or on their service", () => {
    const m = mapModel(model, [
      finding({ id: "s1", severity: "critical", title: "SQL injection", arch_node_id: "api:Wallet" }),
      finding({ id: "s2", category: "dependencies", severity: "low", title: "Old lib", arch_node_id: "api" }),
      finding({ id: "s3", title: "Nowhere", arch_node_id: null }),
      finding({ id: "s4", title: "Dismissed", arch_node_id: "api:Wallet", suppressed: true }),
    ]);
    const sec = m.findings?.filter((f) => f.kind === "security") ?? [];
    expect(sec.map((f) => f.title)).toEqual(["SQL injection", "Old lib"]);
    expect(sec[0]).toMatchObject({ node: "api:Wallet", severity: "error", message: "first line", category: "sast" });
    expect(sec[1]).toMatchObject({ service: "api", severity: "warn" });
    expect(sec[1].node).toBeUndefined();
  });

  it("pins every demo finding to a place that exists on the demo map", () => {
    const ids = new Set([
      ...demo.nodes.map((n) => n.id),
      ...demo.services.map((s) => s.id),
    ]);
    for (const f of demoFindings) if (f.arch_node_id) expect(ids.has(f.arch_node_id), f.id).toBe(true);
    const m = mapModel(demo as unknown as ArchLensModel, demoFindings);
    const logic = m.findings?.filter((f) => !f.kind) ?? [];
    expect(logic.length).toBe(demoFindings.filter((f) => f.category === "logic" && !f.suppressed).length);
  });
});
