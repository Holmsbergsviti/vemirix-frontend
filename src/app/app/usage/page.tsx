"use client";

import { useMemo } from "react";
import { PageHeader } from "@/components/app/shell";
import { StatTile } from "@/components/app/bits";
import {
  Card,
  CardHeader,
  EmptyState,
  ErrorNote,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { compactNumber } from "@/lib/format";
import type { UsageRow } from "@/lib/api/types";

/**
 * Provider and task identifiers arrive as raw snake_case strings. CSS
 * `capitalize` turns "openai" into "Openai", so known names get a real label
 * and anything unrecognised falls back to a readable title-case.
 */
const DISPLAY_NAMES: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  ollama: "Ollama (local)",
  ai_triage: "AI triage",
  explain_finding: "Explain finding",
  executive_summary: "Executive summary",
  generate_fix_plan: "Generate fix plan",
};

function displayName(raw: string): string {
  if (DISPLAY_NAMES[raw]) return DISPLAY_NAMES[raw];
  const spaced = raw.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Roll a list of usage rows up by one of its keys. */
function groupBy(rows: UsageRow[], key: "provider" | "task_name") {
  const map = new Map<string, { calls: number; prompt: number; completion: number }>();
  for (const r of rows) {
    const k = r[key];
    const acc = map.get(k) ?? { calls: 0, prompt: 0, completion: 0 };
    acc.calls += r.calls;
    acc.prompt += r.prompt_tokens;
    acc.completion += r.completion_tokens;
    map.set(k, acc);
  }
  return [...map.entries()]
    .map(([name, v]) => ({ name, ...v, total: v.prompt + v.completion }))
    .sort((a, b) => b.total - a.total);
}

export default function UsagePage() {
  const { workspace } = useSession();
  const wsId = workspace?.id;

  const usage = useAsync(() => api.workspaces.usage(wsId!), [wsId], {
    enabled: !!wsId,
  });

  const rows = useMemo(() => usage.data?.by_task ?? [], [usage.data]);
  const byProvider = useMemo(() => groupBy(rows, "provider"), [rows]);
  const byTask = useMemo(() => groupBy(rows, "task_name"), [rows]);

  const promptTokens = rows.reduce((n, r) => n + r.prompt_tokens, 0);
  const completionTokens = rows.reduce((n, r) => n + r.completion_tokens, 0);
  const totalTokens = usage.data?.total_tokens ?? 0;

  return (
    <>
      <PageHeader
        title="AI usage"
        description="Calls and tokens consumed by the optional reasoning layer, metered per task. The deterministic risk score costs nothing — it never calls a model."
      />

      <div className="space-y-6 px-5 py-6 sm:px-8">
        {usage.error && (
          <ErrorNote>
            {usage.error} — usage is visible to workspace owners and admins only.
          </ErrorNote>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {usage.loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[118px]" />
            ))
          ) : usage.data ? (
            <>
              <StatTile
                label="AI calls"
                value={compactNumber(usage.data.total_calls)}
                hint="across every task"
              />
              <StatTile
                label="Total tokens"
                value={compactNumber(totalTokens)}
                hint="prompt + completion"
              />
              <StatTile
                label="Prompt"
                value={compactNumber(promptTokens)}
                hint={`${pct(promptTokens, totalTokens)} of tokens`}
              />
              <StatTile
                label="Completion"
                value={compactNumber(completionTokens)}
                hint={`${pct(completionTokens, totalTokens)} of tokens`}
              />
            </>
          ) : null}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <BreakdownCard
            title="By provider"
            subtitle="The reasoning layer is model-agnostic; either provider can serve any task"
            rows={byProvider}
            loading={usage.loading}
            total={totalTokens}
          />
          <BreakdownCard
            title="By task"
            subtitle="Per-finding explanation dominates, as expected — it runs once per finding"
            rows={byTask}
            loading={usage.loading}
            total={totalTokens}
          />
        </div>

        <Card className="border-ink-800">
          <div className="flex items-start gap-3 p-5">
            <Icon.Sliders width={17} height={17} className="mt-0.5 shrink-0 text-iris-400" />
            <div>
              <p className="text-[13.5px] font-medium text-fog-100">
                Tokens, not money
              </p>
              <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-fog-400">
                The API meters calls and tokens; it does not price them, so no
                cost figure is shown here rather than one being invented from a
                rate card that would drift. Turning the layer off entirely — by
                removing the provider key on the backend — leaves the scanners,
                the risk score and the reports working exactly as they do now.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}

function pct(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  return `${Math.round((part / whole) * 100)}%`;
}

function BreakdownCard({
  title,
  subtitle,
  rows,
  loading,
  total,
}: {
  title: string;
  subtitle: string;
  rows: { name: string; calls: number; prompt: number; completion: number; total: number }[];
  loading: boolean;
  total: number;
}) {
  return (
    <Card>
      <CardHeader title={title} subtitle={subtitle} />
      {loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={<Icon.Sparkles />}
            title="No AI calls recorded yet"
            body="The reasoning layer runs only when a provider key is configured on the backend."
          />
        </div>
      ) : (
        <ul className="divide-y divide-ink-850">
          {rows.map((r) => (
            <li key={r.name} className="px-5 py-3.5">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-[13.5px] font-medium text-fog-100">
                  {displayName(r.name)}
                </span>
                <span className="text-[13px] tabular-nums text-fog-200">
                  {compactNumber(r.total)} tokens
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-800">
                <div
                  className="h-full rounded-full bg-iris-500"
                  style={{ width: `${total > 0 ? (r.total / total) * 100 : 0}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11.5px] tabular-nums text-fog-500">
                {compactNumber(r.prompt)} prompt ·{" "}
                {compactNumber(r.completion)} completion · {r.calls} calls
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
