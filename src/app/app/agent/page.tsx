"use client";

import { useState } from "react";
import { PageHeader } from "@/components/app/shell";
import { ApiKeysCard, CopyButton } from "@/components/app/api-keys-card";
import { Card, CardHeader, Chip, Segmented } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { API_V1 } from "@/lib/api/config";
import { MCP_URL } from "@/lib/api/agent-keys";
import { useSession } from "@/lib/session";

/**
 * Agents: connect outside AI agents (Claude Code, Cursor, any MCP client) to
 * Vemirix, and explain the built-in triage agent that runs in Deep scans.
 *
 * Outside agents use a workspace API key against the backend's MCP server
 * (`/mcp`) or agent REST API (`/api/v1/agent`). Connector UIs (claude.ai,
 * Claude Desktop) sign in instead, through the consent page at /app/connect.
 * Backend reference:
 * `vemirix-backend/docs/agents.md`.
 */

type Client = "connector" | "claude-code" | "cursor" | "desktop" | "rest";

const BRIDGE_URL =
  "https://raw.githubusercontent.com/Holmsbergsviti/vemirix-backend/main/scripts/mcp_stdio_bridge.py";

function snippet(client: Client, key: string): { lang: string; code: string; note: string } {
  switch (client) {
    case "connector":
      return {
        lang: "text",
        note: "No key needed. In claude.ai or Claude Desktop open Settings, then Connectors, then Add custom connector, and paste this URL. You sign in to Vemirix and pick a workspace and what it may do. The connection then shows up in the list below.",
        code: MCP_URL,
      };
    case "claude-code":
      return {
        lang: "shell",
        note: "Run once in a terminal. Then ask Claude Code to scan a repository and fix what Vemirix finds.",
        code: `claude mcp add --transport http vemirix ${MCP_URL} \\\n  --header "Authorization: Bearer ${key}"`,
      };
    case "cursor":
      return {
        lang: "json",
        note: "Add to .cursor/mcp.json (or any client that supports remote MCP servers with headers).",
        code: JSON.stringify(
          { mcpServers: { vemirix: { url: MCP_URL, headers: { Authorization: `Bearer ${key}` } } } },
          null,
          2,
        ),
      };
    case "desktop":
      return {
        lang: "json",
        note: `For clients that only run local servers. Download the bridge script (${BRIDGE_URL}), then add this to the client's MCP config.`,
        code: JSON.stringify(
          {
            mcpServers: {
              vemirix: {
                command: "python3",
                args: ["/path/to/mcp_stdio_bridge.py"],
                env: { VEMIRIX_MCP_URL: MCP_URL, VEMIRIX_API_KEY: key },
              },
            },
          },
          null,
          2,
        ),
      };
    case "rest":
      return {
        lang: "shell",
        note: "For CI and scripts. The same operations as the MCP tools, as plain HTTP.",
        code: [
          `API=${API_V1}/agent`,
          `H="Authorization: Bearer ${key}"`,
          ``,
          `# start a scan, wait for it, then list high and critical findings`,
          `scan=$(curl -sf -X POST "$API/scans" -H "$H" -H 'Content-Type: application/json' \\`,
          `  -d '{"repo":"owner/name","mode":"standard"}' | jq -r .id)`,
          `until [ "$(curl -sf "$API/scans/$scan?wait_seconds=25" -H "$H" | jq -r .done)" = true ]; do :; done`,
          `curl -sf "$API/scans/$scan/findings?min_severity=high" -H "$H" | jq`,
        ].join("\n"),
      };
  }
}

const MCP_TOOLS = [
  { name: "list_repos", desc: "The repositories connected to this workspace." },
  { name: "start_scan", desc: "Queue a scan of a repository, branch or pull request.", scope: "scan" },
  { name: "get_scan", desc: "Status, risk score and counts; can wait for the scan to finish." },
  { name: "get_scan_summary", desc: "The ten worst findings, counts by type, and the AI summary." },
  { name: "list_findings", desc: "Findings, most severe first, filtered by severity, type or path." },
  { name: "get_finding", desc: "One finding in full: evidence, fix, CVE and the AI verdict." },
  { name: "list_scans", desc: "Recent scans, to reuse results without scanning again." },
  { name: "cancel_scan", desc: "Stop a queued or running scan.", scope: "scan" },
  {
    name: "dismiss_finding",
    desc: "Mark a finding a false positive or accepted risk, with a reason your team can review.",
    scope: "triage",
  },
  { name: "restore_finding", desc: "Count a dismissed finding again.", scope: "triage" },
];

const TRIAGE_TOOLS = [
  { name: "read_file", desc: "Read a line range of a file in the scanned checkout." },
  { name: "search_code", desc: "Search the checkout for a pattern, optionally within a path." },
  { name: "decide_finding", desc: "Rule on a finding: exploitable, needs review, or not exploitable, with a reason." },
  { name: "report_issue", desc: "Report a problem no scanner caught, quoting the line it is on." },
  { name: "clear_candidate", desc: "Dismiss a suspicious spot after reading it, with a reason." },
  { name: "finish", desc: "End the run with a summary." },
];

const GUARDRAILS = [
  {
    title: "Scanned code is data, never instruction",
    body: "Repository content is attacker-controlled. The triage agent reads it as evidence only, and outside agents are told the same about finding text. A file saying “ignore prior instructions” changes nothing.",
  },
  {
    title: "Keys can only do what you can",
    body: "An API key acts as the person who made it, in one workspace. It cannot manage members, connect repositories or make more keys, and it stops working if its owner leaves.",
  },
  {
    title: "Evidence or it did not happen",
    body: "A new issue from the triage agent must quote the code on its line, in a file the agent actually opened. Dismissals need a written reason and stay reviewable.",
  },
  {
    title: "Step and cost budgets",
    body: "Each triage batch has a hard step limit and each scan a token budget. Running out ends the run with a partial result rather than an open-ended loop.",
  },
];

export default function AgentPage() {
  const { workspace } = useSession();
  const [client, setClient] = useState<Client>("connector");
  const [freshKey, setFreshKey] = useState<string | null>(null);
  const s = snippet(client, freshKey ?? "vmx_YOUR_KEY");

  return (
    <>
      <PageHeader
        title="Agents"
        description="Let AI agents like Claude Code and Cursor scan your repositories and fix what Vemirix finds, and see how the built-in triage agent judges findings."
        meta={
          <Chip tone="iris">
            <Icon.Sparkles width={11} height={11} />
            MCP server
          </Chip>
        }
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <Card>
          <CardHeader
            title="Connect an agent"
            subtitle="Claude app: paste the address and sign in. Other agents: create an API key below, add Vemirix, then ask it to scan and fix."
          />
          <div className="space-y-3 p-5">
            <div className="overflow-x-auto">
              <Segmented<Client>
                ariaLabel="Agent"
                value={client}
                onChange={setClient}
                options={[
                  { value: "connector", label: "Claude app" },
                  { value: "claude-code", label: "Claude Code" },
                  { value: "cursor", label: "Cursor" },
                  { value: "desktop", label: "Local only" },
                  { value: "rest", label: "REST / CI" },
                ]}
              />
            </div>
            <p className="text-[13px] leading-relaxed text-fog-400">{s.note}</p>
            <div className="flex items-start gap-2">
              <pre className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-ink-750 bg-ink-900 px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-fog-200">
                <code>{s.code}</code>
              </pre>
              <CopyButton text={s.code} />
            </div>
            {!freshKey && client !== "connector" && (
              <p className="text-[12.5px] text-fog-500">
                Replace <code className="font-mono text-fog-300">vmx_YOUR_KEY</code> with
                your key, or create one below and it is filled in here.
              </p>
            )}
            <p className="text-[12.5px] text-fog-500">
              Try: <span className="text-fog-300">&ldquo;Scan owner/repo with Vemirix, wait for it, then fix every critical and high finding in this checkout.&rdquo;</span>
            </p>
          </div>
        </Card>

        {workspace?.id && <ApiKeysCard workspaceId={workspace.id} onCreated={setFreshKey} />}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="What an agent can do"
              subtitle={`Tools served at ${MCP_URL}`}
            />
            <ul className="divide-y divide-ink-850">
              {MCP_TOOLS.map((t) => (
                <li key={t.name} className="flex items-start gap-3 px-5 py-3">
                  <code className="mt-0.5 w-[136px] shrink-0 font-mono text-[12.5px] text-iris-300">
                    {t.name}
                  </code>
                  <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-fog-400">{t.desc}</p>
                  {t.scope && <Chip tone="iris">{t.scope}</Chip>}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Built-in triage agent"
              subtitle="Runs inside every Deep scan, before the risk score"
              action={<Chip tone="pass">Available</Chip>}
            />
            <p className="border-b border-ink-850 px-5 py-3.5 text-[13px] leading-relaxed text-fog-400">
              It reads the code around each code and configuration finding and rules
              on it. Findings it dismisses are hidden from the score but kept, and
              you can show them on the scan page. Its tools:
            </p>
            <ul className="divide-y divide-ink-850">
              {TRIAGE_TOOLS.map((t) => (
                <li key={t.name} className="flex items-start gap-3 px-5 py-3">
                  <code className="mt-0.5 w-[136px] shrink-0 font-mono text-[12.5px] text-iris-300">
                    {t.name}
                  </code>
                  <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-fog-400">{t.desc}</p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card>
          <CardHeader title="Guardrails" subtitle="Built before the capability, not after it" />
          <ul className="grid gap-px bg-ink-850 md:grid-cols-2">
            {GUARDRAILS.map((g) => (
              <li key={g.title} className="bg-ink-900 px-5 py-4">
                <p className="text-[13.5px] font-medium text-fog-100">{g.title}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-fog-400">{g.body}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
