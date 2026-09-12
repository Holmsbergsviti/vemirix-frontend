"use client";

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
import { compactNumber, usd } from "@/lib/format";
import type { UsageBucket } from "@/lib/api/types";

export default function UsagePage() {
  const { workspace } = useSession();
  const wsId = workspace?.id;

  const usage = useAsync(() => api.workspaces.usage(wsId!), [wsId], {
    enabled: !!wsId,
  });

  const u = usage.data;
  const totalTokens = u ? u.total_prompt_tokens + u.total_completion_tokens : 0;

  return (
    <>
      <PageHeader
        title="AI usage"
        description="Token consumption and cost for the optional reasoning layer, metered per call. The deterministic risk score costs nothing — it never calls a model."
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
          ) : u ? (
            <>
              <StatTile label="Total spend" value={usd(u.total_cost_usd)} hint="this workspace, all time" />
              <StatTile label="Tokens" value={compactNumber(totalTokens)} hint="prompt + completion" />
              <StatTile
                label="Prompt"
                value={compactNumber(u.total_prompt_tokens)}
                hint={`${Math.round((u.total_prompt_tokens / Math.max(totalTokens, 1)) * 100)}% of tokens`}
              />
              <StatTile
                label="Completion"
                value={compactNumber(u.total_completion_tokens)}
                hint={`${Math.round((u.total_completion_tokens / Math.max(totalTokens, 1)) * 100)}% of tokens`}
              />
            </>
          ) : null}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <BreakdownCard
            title="By provider"
            subtitle="The reasoning layer is model-agnostic; either provider can serve any task"
            data={u?.by_provider}
            loading={usage.loading}
            total={u?.total_cost_usd ?? 0}
          />
          <BreakdownCard
            title="By task"
            subtitle="Per-finding explanation dominates, as expected — it runs once per finding"
            data={u?.by_task}
            loading={usage.loading}
            total={u?.total_cost_usd ?? 0}
          />
        </div>

        <Card className="border-ink-800">
          <div className="flex items-start gap-3 p-5">
            <Icon.Sliders width={17} height={17} className="mt-0.5 shrink-0 text-iris-400" />
            <div>
              <p className="text-[13.5px] font-medium text-fog-100">
                Keeping this number down
              </p>
              <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-fog-400">
                Explanations are cached by finding fingerprint, so re-scanning an
                unchanged file costs nothing. Turning the layer off entirely — by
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

function BreakdownCard({
  title,
  subtitle,
  data,
  loading,
  total,
}: {
  title: string;
  subtitle: string;
  data: Record<string, UsageBucket> | undefined;
  loading: boolean;
  total: number;
}) {
  const rows = Object.entries(data ?? {}).sort((a, b) => b[1].cost_usd - a[1].cost_usd);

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
          <EmptyState icon={<Icon.Sparkles />} title="No AI calls recorded yet" />
        </div>
      ) : (
        <ul className="divide-y divide-ink-850">
          {rows.map(([name, b]) => {
            const share = total > 0 ? (b.cost_usd / total) * 100 : 0;
            return (
              <li key={name} className="px-5 py-3.5">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[13.5px] font-medium capitalize text-fog-100">
                    {name.replace(/_/g, " ")}
                  </span>
                  <span className="text-[13px] tabular-nums text-fog-200">
                    {usd(b.cost_usd)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-800">
                  <div
                    className="h-full rounded-full bg-iris-500"
                    style={{ width: `${share}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11.5px] tabular-nums text-fog-500">
                  {compactNumber(b.prompt_tokens)} prompt ·{" "}
                  {compactNumber(b.completion_tokens)} completion
                  {b.calls !== undefined && ` · ${b.calls} calls`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
