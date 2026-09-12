"use client";

import { PageHeader } from "@/components/app/shell";
import { Card, CardHeader, Chip, Button } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";

/**
 * Phase v3 surface, deliberately built before the agent exists.
 *
 * It states what the agent will and will not be allowed to do, and reserves the
 * layout the run trace will occupy — a plan/act/observe timeline with a budget
 * meter. Wiring the real agent then means filling panels, not designing a page
 * under deadline.
 */

const TOOLS = [
  { name: "read_file", desc: "Read a file, or a line range of one, from the scanned checkout.", status: "planned" },
  { name: "query_ast", desc: "Ask structural questions of the Python AST — callers, assignments, decorators.", status: "planned" },
  { name: "trace_taint", desc: "Follow a value from a request boundary to the flagged line.", status: "planned" },
  { name: "git_blame", desc: "When a line was introduced, by which commit, alongside what else.", status: "planned" },
  { name: "lookup_advisory", desc: "Resolve a package and version against the OSV database.", status: "available" },
  { name: "dependency_graph", desc: "Whether a vulnerable package is a direct or transitive dependency.", status: "planned" },
];

const GUARDRAILS = [
  {
    title: "Scanned code is data, never instruction",
    body: "Repository content, commit messages and dependency metadata are attacker-controlled. They enter the model on a separate channel with provenance tags, and the agent's outputs are schema-constrained — a file containing “ignore prior instructions” changes nothing.",
  },
  {
    title: "The finding is the anchor",
    body: "The agent never free-roams a codebase looking for bugs. Every run starts from one concrete finding — a rule, a file, a line — and its job is to adjudicate that anchor.",
  },
  {
    title: "Step and cost budgets",
    body: "Every run has a hard step limit and a token budget. Exhausting either ends the run with a partial result rather than an open-ended loop. Reliability beats sophistication.",
  },
  {
    title: "No write access",
    body: "The triage agent reads. The remediation agent, when it arrives, will open a pull request — and a human will merge it. Neither will ever push to a branch directly.",
  },
];

export default function AgentPage() {
  return (
    <>
      <PageHeader
        title="Security agent"
        description="A tool-using triage layer that adjudicates findings instead of merely listing them. Not yet enabled on this workspace."
        meta={
          <Chip tone="iris">
            <Icon.Sparkles width={11} height={11} />
            Phase v3 · in development
          </Chip>
        }
        action={
          <Button variant="secondary" disabled>
            Join the preview
          </Button>
        }
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        <Card className="overflow-hidden">
          <div className="grid gap-px bg-ink-850 md:grid-cols-3">
            {[
              {
                n: "1",
                t: "Correlate",
                b: "Merge duplicates across the three scanners and group findings that share a root cause.",
              },
              {
                n: "2",
                t: "Investigate",
                b: "Read the surrounding code, trace whether untrusted input reaches it, check the deployment context.",
              },
              {
                n: "3",
                t: "Adjudicate",
                b: "Return a verdict with a rationale citing the evidence it read — never the model's recollection.",
              },
            ].map((s) => (
              <div key={s.n} className="bg-ink-900 p-6">
                <span className="font-mono text-[12.5px] text-iris-400">0{s.n}</span>
                <h3 className="mt-2 text-[15px] font-semibold text-fog-100">{s.t}</h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog-400">{s.b}</p>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card>
            <CardHeader
              title="Tool interface"
              subtitle="Small, typed, composable — the agent may call these and nothing else"
            />
            <ul className="divide-y divide-ink-850">
              {TOOLS.map((t) => (
                <li key={t.name} className="flex items-start gap-3 px-5 py-3.5">
                  <code className="mt-0.5 shrink-0 font-mono text-[12.5px] text-iris-300">
                    {t.name}
                  </code>
                  <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-fog-400">
                    {t.desc}
                  </p>
                  <Chip tone={t.status === "available" ? "pass" : "neutral"}>
                    {t.status}
                  </Chip>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader
              title="Guardrails"
              subtitle="Built before the capability, not after it"
            />
            <ul className="divide-y divide-ink-850">
              {GUARDRAILS.map((g) => (
                <li key={g.title} className="px-5 py-4">
                  <p className="text-[13.5px] font-medium text-fog-100">{g.title}</p>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-fog-400">
                    {g.body}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* Reserved layout for the run trace. */}
        <Card>
          <CardHeader
            title="Run trace"
            subtitle="Plan → act → observe, with the budget consumed at each step"
          />
          <div className="p-5">
            <div className="rounded-lg border border-dashed border-ink-700 p-8 text-center">
              <p className="text-[13.5px] text-fog-400">
                Nothing to show yet — this panel fills in once a triage run has
                executed against a scan.
              </p>
              <p className="mx-auto mt-2 max-w-md text-[12.5px] leading-relaxed text-fog-500">
                Every step will be recorded: the tool called, the arguments, what
                came back, and the tokens spent. An agent whose reasoning you
                cannot audit is not one you should trust with a security verdict.
              </p>
            </div>
          </div>
        </Card>

        <Card className="border-ink-800">
          <div className="flex items-start gap-3 p-5">
            <Icon.Alert
              width={17}
              height={17}
              className="mt-0.5 shrink-0 text-[var(--color-sev-medium)]"
            />
            <div>
              <p className="text-[13.5px] font-medium text-fog-100">
                A note on what this will and will not do
              </p>
              <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-fog-400">
                Published benchmarks put state-of-the-art agents at roughly 18% on
                autonomous proof-of-vulnerability generation and 34% on patching.
                Vemirix is not aiming at that number. It is aiming at the part
                that measurably works today — adjudicating findings that already
                exist, where published results cut false-positive rates from over
                90% to single digits. The scope is narrower on purpose.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
