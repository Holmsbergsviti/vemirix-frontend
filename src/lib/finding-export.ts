/**
 * Getting findings out of Vemirix: a CSV or JSON file of a scan's list, a
 * Markdown write-up of one finding, and a prefilled GitHub issue.
 *
 * Credential findings never carry their evidence out: the evidence of a
 * secret is the secret, and a file, a ticket or a public issue is exactly
 * where it must not be copied to.
 */
import type { Finding } from "./api/types";
import { CATEGORY_LABELS } from "./severity";

const SECRET_NOTE = "(hidden: credential evidence is never exported)";

function evidenceFor(f: Finding): string {
  if (!f.evidence) return "";
  return f.category === "secrets" ? SECRET_NOTE : f.evidence;
}

export function locationOf(f: Finding): string | null {
  if (!f.file_path) return null;
  const lines = f.line_start
    ? `:${f.line_start}${f.line_end && f.line_end !== f.line_start ? `-${f.line_end}` : ""}`
    : "";
  return `${f.file_path}${lines}`;
}

/** RFC 4180 quoting, and no leading = + - @ so a spreadsheet won't run it. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const CSV_COLUMNS: [string, (f: Finding) => unknown][] = [
  ["severity", (f) => f.severity],
  ["category", (f) => CATEGORY_LABELS[f.category]],
  ["title", (f) => f.title],
  ["location", (f) => locationOf(f)],
  ["cve", (f) => f.cve_id],
  ["cvss", (f) => f.cvss_score],
  ["confidence", (f) => f.confidence],
  ["dismissed", (f) => (f.suppressed ? "yes" : "no")],
  ["description", (f) => f.description],
  ["remediation", (f) => f.remediation ?? f.ai_fix_step],
  ["evidence", (f) => evidenceFor(f)],
  ["fingerprint", (f) => f.fingerprint],
];

export function findingsToCsv(findings: Finding[]): string {
  const head = CSV_COLUMNS.map(([name]) => name).join(",");
  const rows = findings.map((f) => CSV_COLUMNS.map(([, get]) => csvCell(get(f))).join(","));
  return [head, ...rows].join("\r\n") + "\r\n";
}

export function findingsToJson(findings: Finding[]): string {
  return JSON.stringify(
    findings.map((f) => ({ ...f, evidence: evidenceFor(f) || null })),
    null,
    2,
  );
}

/** A write-up to paste into a ticket, a PR or a chat. */
export function findingMarkdown(f: Finding, repoFullName?: string | null): string {
  const where = locationOf(f);
  const parts = [
    `### [${f.severity.toUpperCase()}] ${f.title}`,
    "",
    [
      repoFullName && `**Repository:** ${repoFullName}`,
      where && `**Location:** \`${where}\``,
      `**Type:** ${CATEGORY_LABELS[f.category]}`,
      f.cve_id && `**CVE:** ${f.cve_id}${f.cvss_score ? ` (CVSS ${f.cvss_score})` : ""}`,
    ]
      .filter(Boolean)
      .join("  \n"),
    "",
    f.description,
  ];
  const ev = evidenceFor(f);
  if (ev) parts.push("", "**Evidence**", "", "```", ev, "```");
  const fix = f.remediation ?? f.ai_fix_step;
  if (fix) parts.push("", "**How to fix**", "", fix);
  parts.push("", "_Found by Vemirix._");
  return parts.join("\n");
}

/** GitHub's "new issue" page with title and body filled in; null without a repo. */
export function githubIssueUrl(f: Finding, repoFullName: string | null | undefined): string | null {
  if (!repoFullName || !/^[\w.-]+\/[\w.-]+$/.test(repoFullName)) return null;
  // GitHub refuses very long URLs; trim the body rather than fail.
  const body = findingMarkdown(f).slice(0, 6000);
  const q = new URLSearchParams({
    title: `[${f.severity}] ${f.title}`.slice(0, 250),
    body,
    labels: "security",
  });
  return `https://github.com/${repoFullName}/issues/new?${q.toString()}`;
}

/** Save text as a file in the browser. */
export function downloadText(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * A ready-to-paste instruction for a coding agent (Claude Code, Cursor, ...):
 * what is wrong, where, and what a good fix must do. Credential evidence is
 * left out, and the agent is told to rotate the secret, not just delete it.
 */
export function findingAgentPrompt(f: Finding, repoFullName?: string | null): string {
  const where = locationOf(f);
  const lines = [
    `Fix this security finding${repoFullName ? ` in ${repoFullName}` : ""}.`,
    "",
    `Finding: [${f.severity.toUpperCase()}] ${f.title}`,
    where ? `Location: ${where}` : null,
    f.cve_id ? `CVE: ${f.cve_id}` : null,
    "",
    `What is wrong: ${f.description}`,
  ];
  const ev = evidenceFor(f);
  if (ev) lines.push("", "Evidence:", "```", ev, "```");
  const fix = f.remediation ?? f.ai_fix_step;
  if (fix) lines.push("", `Suggested fix: ${fix}`);
  lines.push(
    "",
    "Requirements:",
    "- Make the smallest change that removes the problem; do not refactor unrelated code.",
    "- Keep existing behaviour and tests working, and add a test that fails without the fix where practical.",
  );
  if (f.category === "secrets") {
    lines.push("- Remove the credential from the code and load it from configuration; tell me it must be rotated, since it is exposed.");
  }
  if (f.category === "dependencies") {
    lines.push("- Upgrade to the fixed version, update the lockfile, and run the tests.");
  }
  lines.push("- Explain what you changed in two sentences.");
  return lines.filter((l): l is string => l !== null).join("\n");
}
