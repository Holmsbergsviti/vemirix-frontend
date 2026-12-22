"use client";

/**
 * Settings > Activity: who did what in the workspace, with CSV / JSON export.
 * Owners and admins only; the API answers 403 to members.
 */
import { useEffect, useState, type ReactNode, type SVGProps } from "react";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  EmptyState,
  ErrorNote,
  Segmented,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { activity } from "@/lib/api/activity";
import { ACTIVITY_CATEGORIES, ACTIVITY_PERIODS, sinceForPeriod } from "@/lib/activity";
import { absoluteTime, relativeTime } from "@/lib/format";
import { useAsync } from "@/lib/use-async";
import type { ActivityCategory, ActivityEvent, WorkspaceRole } from "@/lib/api/types";

const CATEGORY_ICON: Record<ActivityCategory, (p: SVGProps<SVGSVGElement>) => ReactNode> = {
  auth: Icon.Lock,
  member: Icon.Users,
  repo: Icon.Repo,
  scan: Icon.Scan,
  finding: Icon.Bug,
  settings: Icon.Gear,
};

const PAGE = 50;

function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ActivityCard({
  workspaceId,
  role,
}: {
  workspaceId: string;
  role: WorkspaceRole | null;
}) {
  const canRead = role === "owner" || role === "admin";
  const [category, setCategory] = useState<ActivityCategory | "all">("all");
  const [period, setPeriod] = useState("30");
  const [older, setOlder] = useState<ActivityEvent[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState<"csv" | "json" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const filters = {
    category: category === "all" ? undefined : category,
    since: sinceForPeriod(period),
  };
  const first = useAsync(
    () => activity.list(workspaceId, { ...filters, limit: PAGE }),
    [workspaceId, category, period],
    { enabled: canRead },
  );

  useEffect(() => {
    setOlder([]);
    setCursor(first.data?.next_cursor ?? null);
  }, [first.data]);

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await activity.list(workspaceId, { ...filters, limit: PAGE, before: cursor });
      setOlder((prev) => [...prev, ...page.events]);
      setCursor(page.next_cursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load more.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function download(format: "csv" | "json") {
    setExporting(format);
    setError(null);
    setNote(null);
    try {
      const file = await activity.export(workspaceId, format, filters);
      saveFile(file.blob, file.filename);
      if (file.truncated) setNote("Only the newest 50,000 events were exported. Pick a shorter period for the rest.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export failed.");
    } finally {
      setExporting(null);
    }
  }

  if (!canRead) {
    return (
      <Card>
        <CardHeader title="Activity log" />
        <p className="px-5 py-6 text-sm text-fog-400">Only owners and admins can see the activity log.</p>
      </Card>
    );
  }

  const events = [...(first.data?.events ?? []), ...older];

  return (
    <Card>
      <CardHeader
        title="Activity log"
        subtitle="Kept for a year."
        action={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={exporting === "csv"}
              disabled={exporting !== null}
              onClick={() => void download("csv")}
            >
              <Icon.Download width={14} height={14} /> CSV
            </Button>
            <Button
              size="sm"
              variant="ghost"
              loading={exporting === "json"}
              disabled={exporting !== null}
              onClick={() => void download("json")}
            >
              JSON
            </Button>
          </div>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-750 px-5 py-3">
        <Segmented
          ariaLabel="What to show"
          options={ACTIVITY_CATEGORIES}
          value={category}
          onChange={setCategory}
        />
        <Segmented
          ariaLabel="Period"
          options={ACTIVITY_PERIODS.map(({ value, label }) => ({ value, label }))}
          value={period}
          onChange={setPeriod}
        />
      </div>

      <div className="space-y-3 p-5">
        {(error || first.error) && <ErrorNote>{error ?? first.error}</ErrorNote>}
        {note && <p className="text-[13px] text-fog-400">{note}</p>}

        {first.loading && !first.data ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : events.length === 0 && !first.error ? (
          <EmptyState icon={<Icon.Clock width={18} height={18} />} title="Nothing in this period" />
        ) : (
          <ol className="divide-y divide-ink-850">
            {events.map((e) => (
              <ActivityRow key={e.id} event={e} />
            ))}
          </ol>
        )}

        {cursor && (
          <div className="pt-1">
            <Button size="sm" variant="ghost" loading={loadingMore} onClick={() => void loadMore()}>
              Load older
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

function ActivityRow({ event: e }: { event: ActivityEvent }) {
  const CategoryIcon = CATEGORY_ICON[e.category] ?? Icon.Clock;
  const repo = typeof e.details.repo === "string" ? e.details.repo : null;
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-ink-800 text-fog-400">
        <CategoryIcon width={14} height={14} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] leading-snug text-fog-300">
          <span className="font-medium text-fog-100">{e.actor.name}</span> {e.summary}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {e.actor.kind === "api_key" && <Chip tone="iris">API key</Chip>}
          {e.actor.kind === "system" && <Chip>Automatic</Chip>}
          {repo && <Chip>{repo}</Chip>}
        </div>
      </div>
      <time
        dateTime={e.at}
        title={absoluteTime(e.at)}
        className="shrink-0 pt-0.5 text-[12px] tabular-nums text-fog-500"
      >
        {relativeTime(e.at)}
      </time>
    </li>
  );
}
