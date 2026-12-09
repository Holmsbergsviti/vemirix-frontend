import { describe, expect, it } from "vitest";
import type { Finding } from "./api/types";
import { csvCell, findingAgentPrompt, findingMarkdown, findingsToCsv, githubIssueUrl } from "./finding-export";

const base = {
  id: "f1",
  category: "sast",
  severity: "high",
  confidence: 0.95,
  title: "SQL built from request input",
  description: "The query text includes `q`.",
  file_path: "app/db.py",
  line_start: 12,
  line_end: 14,
  evidence: "cursor.execute(f\"... {q}\")",
  remediation: "Use parameters.",
  cve_id: null,
  cvss_score: null,
  ai_explanation: null,
  ai_fix_step: null,
  fingerprint: "fp1",
} as unknown as Finding;

describe("finding export", () => {
  it("quotes CSV cells and defuses formulas", () => {
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell(null)).toBe("");
  });

  it("never exports a secret's evidence", () => {
    const secret = { ...base, category: "secrets", evidence: "AKIAREALKEY" } as Finding;
    expect(findingsToCsv([secret])).not.toContain("AKIAREALKEY");
    expect(findingMarkdown(secret)).not.toContain("AKIAREALKEY");
    expect(githubIssueUrl(secret, "acme/api")).not.toContain("AKIAREALKEY");
    expect(findingMarkdown(base)).toContain("cursor.execute");
  });

  it("builds a Markdown write-up and a GitHub issue link", () => {
    const md = findingMarkdown(base, "acme/api");
    expect(md).toContain("### [HIGH] SQL built from request input");
    expect(md).toContain("`app/db.py:12-14`");
    const url = githubIssueUrl(base, "acme/api")!;
    expect(url.startsWith("https://github.com/acme/api/issues/new?")).toBe(true);
    expect(githubIssueUrl(base, "not a repo/../x")).toBeNull();
  });

  it("writes an agent prompt without secret evidence", () => {
    const secret = { ...base, category: "secrets", evidence: "AKIAREALKEY" } as Finding;
    const prompt = findingAgentPrompt(secret, "acme/api");
    expect(prompt).not.toContain("AKIAREALKEY");
    expect(prompt).toContain("rotated");
    expect(findingAgentPrompt(base)).toContain("`app/db.py:12-14`".replace(/`/g, ""));
  });
});
