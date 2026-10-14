"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "@/components/ui/icons";
import {
  Card,
  CardHeader,
  EmptyState,
  ErrorNote,
  Segmented,
  Skeleton,
} from "@/components/ui/primitives";
import { api } from "@/lib/api/endpoints";
import type { Severity, TrendPoint } from "@/lib/api/types";
import { cx } from "@/lib/format";
import { SEVERITY_STYLES } from "@/lib/severity";
import { useAsync } from "@/lib/use-async";

type Range = "30" | "90" | "180";
type Counted = Extract<Severity, "critical" | "high" | "medium" | "low">;

const RANGES: { value: Range; label: string }[] = [
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "180", label: "180d" },
];

const PANELS: Counted[] = ["critical", "high", "medium", "low"];

/**
 * Open findings over time, one small chart per severity.
 *
 * Counts, not the risk score: the score saturates by design (forty criticals
 * and four both read 99, see the backend's `app/ai/risk_score.py`), so it
 * cannot show remediation progress. Small multiples rather than one chart,
 * because medium counts run an order of magnitude above critical ones and a
 * shared axis would flatten exactly the line that matters most. Each panel
 * states its own start and end numbers so its private scale cannot mislead.
 *
 * Hovering (or arrowing through) any panel moves one shared crosshair, so
 * every panel reads out the same day.
 */
export function RiskTrendCard({ workspaceId }: { workspaceId: string | undefined }) {
  const [range, setRange] = useState<Range>("90");
  const [hover, setHover] = useState<number | null>(null);

  const trend = useAsync(
    () => api.workspaces.trends(workspaceId!, Number(range)),
    [workspaceId, range],
    { enabled: !!workspaceId },
  );
  const points = useMemo(() => trend.data ?? [], [trend.data]);

  // The line starts on the first day anything had been scanned: before that
  // the counts are unknown, not zero.
  const startIdx = points.findIndex((p) => p.repos_scanned > 0);
  const end = points.at(-1) ?? null;
  // Changes are measured from the first day every repository scanned today
  // had a scan. Before that, a repository's first scan adds all its findings
  // at once, which is coverage growing, not risk growing. Repositories never
  // drop out of the series (a detached one is excluded from every day), so
  // `repos_scanned` only rises and this is a like-for-like comparison.
  const baseIdx = end ? points.findIndex((p) => p.repos_scanned === end.repos_scanned) : -1;
  const start = startIdx >= 0 ? points[baseIdx] : null;
  const shown = hover !== null ? points[hover] : end;

  return (
    <Card>
      <CardHeader
        title="Risk over time"
        subtitle="Open findings across every repository, from each one's latest succeeded scan as of that day"
        action={
          <Segmented
            ariaLabel="Time range"
            options={RANGES}
            value={range}
            onChange={(v) => {
              setHover(null);
              setRange(v);
            }}
          />
        }
      />
      <div className="p-5">
        {trend.error ? (
          <ErrorNote>{trend.error}</ErrorNote>
        ) : trend.loading || !trend.data ? (
          <div className="space-y-4">
            <Skeleton className="h-6 w-72" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {PANELS.map((s) => (
                <Skeleton key={s} className="h-[148px]" />
              ))}
            </div>
          </div>
        ) : !start || !end ? (
          <EmptyState
            icon={<Icon.Chart />}
            title="No completed scans in this window"
            body="The trend starts once a repository has a succeeded scan."
          />
        ) : (
          <>
            <Headline
              start={start}
              end={end}
              onboarding={baseIdx > startIdx}
              hovered={hover !== null ? shown : null}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {PANELS.map((s) => (
                <Panel
                  key={s}
                  severity={s}
                  points={points}
                  startIdx={startIdx}
                  baseIdx={baseIdx}
                  hover={hover}
                  onHover={setHover}
                />
              ))}
            </div>
            <TrendTable points={points.slice(startIdx)} />
          </>
        )}
      </div>
    </Card>
  );
}

function formatDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Direction of a count change, worded and iconed so colour is never alone. */
function Delta({ from, to }: { from: number; to: number }) {
  const diff = to - from;
  if (diff === 0) {
    return <span className="text-[12px] text-fog-500">no change</span>;
  }
  const down = diff < 0;
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 text-[12px] font-medium tabular-nums",
        down ? "text-[var(--color-sev-pass)]" : "text-[var(--color-sev-critical)]",
      )}
    >
      {down ? <Icon.ArrowDown width={12} height={12} /> : <Icon.ArrowUp width={12} height={12} />}
      {down ? "down" : "up"} {Math.abs(diff)}
    </span>
  );
}

/** The one-line answer: are the findings that matter going down? */
function Headline({
  start,
  end,
  onboarding,
  hovered,
}: {
  start: TrendPoint;
  end: TrendPoint;
  /** Repositories got their first scan inside the window. */
  onboarding: boolean;
  hovered: TrendPoint | null;
}) {
  if (hovered) {
    return (
      <p className="text-[13.5px] text-fog-300">
        <span className="font-medium text-fog-100">{formatDay(hovered.date)}</span>
        <span className="text-ink-600"> · </span>
        <span className="tabular-nums">{hovered.critical + hovered.high}</span> critical and
        high open across <span className="tabular-nums">{hovered.repos_scanned}</span>{" "}
        {hovered.repos_scanned === 1 ? "repository" : "repositories"}
      </p>
    );
  }
  const from = start.critical + start.high;
  const to = end.critical + end.high;
  const repos = `${end.repos_scanned} ${end.repos_scanned === 1 ? "repository" : "repositories"}`;
  if (start === end) {
    return (
      <p className="text-[13.5px] text-fog-300">
        <span className="font-medium tabular-nums text-fog-100">{to}</span> critical and
        high open across {repos}. One was first scanned today, so there is no
        like-for-like change to show yet.
      </p>
    );
  }
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-fog-300">
      <span>
        Critical and high open:{" "}
        <span className="tabular-nums text-fog-100">{from}</span>
        {" → "}
        <span className="font-medium tabular-nums text-fog-100">{to}</span> since{" "}
        {formatDay(start.date)}
      </span>
      <Delta from={from} to={to} />
      {onboarding && (
        <span className="basis-full text-[12px] text-fog-500">
          Compared from the first day all {repos} had been scanned. The dashed
          stretch before it is repositories getting their first scan.
        </span>
      )}
    </p>
  );
}

const VB_H = 100;

function Panel({
  severity,
  points,
  startIdx,
  baseIdx,
  hover,
  onHover,
}: {
  severity: Counted;
  points: TrendPoint[];
  /** First day with any scan: where the line starts. */
  startIdx: number;
  /** First day every repository had a scan: where changes are measured from. */
  baseIdx: number;
  hover: number | null;
  onHover: (i: number | null) => void;
}) {
  const style = SEVERITY_STYLES[severity];
  const color = `var(--color-sev-${severity})`;
  const values = points.map((p) => p[severity]);
  const n = values.length;
  const max = Math.max(1, ...values);
  // Headroom so a flat line at the maximum does not sit on the card edge.
  const yMax = max * 1.15;
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v: number) => VB_H - (v / yMax) * VB_H;

  // Days before anything was scanned are not zero findings, they are unknown:
  // the line starts at the first scanned day.
  // It is dashed until every repository has been scanned, because rises
  // there are coverage, not risk.
  const path = (a: number, b: number) =>
    values
      .slice(a, b + 1)
      .map((v, i) => `${i ? "L" : "M"}${x(a + i)},${y(v)}`)
      .join(" ");
  const onboarding = baseIdx > startIdx ? path(startIdx, baseIdx) : null;
  const line = path(baseIdx, n - 1);
  const area = `${line} L${x(n - 1)},${VB_H} L${x(baseIdx)},${VB_H} Z`;

  const from = values[baseIdx];
  const to = values[n - 1];
  const active = hover !== null && hover >= startIdx ? hover : null;

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (n - 1));
    onHover(Math.min(n - 1, Math.max(startIdx, i)));
  };
  const step = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const cur = hover ?? n - 1;
    const next = cur + (e.key === "ArrowLeft" ? -1 : 1);
    onHover(Math.min(n - 1, Math.max(startIdx, next)));
  };

  return (
    <div className="rounded-lg border border-ink-800 bg-ink-850/50 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-fog-400">
          <span className={cx("size-2 rounded-full", style.fill)} />
          {style.label}
        </span>
        {active === null && <Delta from={from} to={to} />}
      </div>
      <p className="mt-1.5 text-[24px] font-semibold leading-none tabular-nums text-fog-100">
        {active !== null ? values[active] : to}
        {active === null && from !== to && (
          <span className="ml-1.5 text-[12px] font-normal text-fog-500">from {from}</span>
        )}
      </p>

      <div
        role="img"
        tabIndex={0}
        aria-label={`${style.label} findings, ${from} on ${formatDay(points[baseIdx].date)}, ${to} on ${formatDay(points[n - 1].date)}. Use the arrow keys to read each day.`}
        className="relative mt-3 h-16 cursor-crosshair touch-none rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-iris-400"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => onHover(null)}
        onKeyDown={step}
        onBlur={() => onHover(null)}
      >
        <svg
          viewBox={`0 0 100 ${VB_H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`trend-fill-${severity}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <line
            x1={0}
            x2={100}
            y1={VB_H}
            y2={VB_H}
            stroke="var(--color-ink-700)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {onboarding && (
            <path
              d={onboarding}
              fill="none"
              stroke={color}
              strokeOpacity={0.45}
              strokeWidth={1.5}
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path d={area} fill={`url(#trend-fill-${severity})`} />
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {active !== null && (
          <>
            <span
              className="pointer-events-none absolute inset-y-0 w-px bg-fog-500/50"
              style={{ left: `${x(active)}%` }}
            />
            <span
              className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-ink-900"
              style={{
                left: `${x(active)}%`,
                top: `${(y(values[active]) / VB_H) * 100}%`,
                background: color,
              }}
            />
          </>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-fog-500">
        <span>{formatDay(points[startIdx].date)}</span>
        <span>peak {max}</span>
      </div>
    </div>
  );
}

/** The same series as rows, for screen readers and for exact numbers. */
function TrendTable({ points }: { points: TrendPoint[] }) {
  // Only the days something changed; ninety identical rows say nothing.
  const rows = points.filter((p, i) => {
    const prev = points[i - 1];
    return (
      !prev ||
      i === points.length - 1 ||
      PANELS.some((s) => p[s] !== prev[s]) ||
      p.repos_scanned !== prev.repos_scanned
    );
  });
  return (
    <details className="mt-4 text-[12.5px] text-fog-400">
      <summary className="cursor-pointer select-none hover:text-fog-200">
        View as table
      </summary>
      <div className="thin-scroll mt-3 overflow-x-auto">
        <table className="w-full min-w-[480px] text-left tabular-nums">
          <thead>
            <tr className="border-b border-ink-800 text-[11px] uppercase tracking-wider text-fog-500">
              <th className="py-2 pr-3 font-medium">Day</th>
              {PANELS.map((s) => (
                <th key={s} className="px-3 py-2 text-right font-medium">
                  {SEVERITY_STYLES[s].label}
                </th>
              ))}
              <th className="py-2 pl-3 text-right font-medium">Repos scanned</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-850">
            {rows.map((p) => (
              <tr key={p.date}>
                <td className="py-1.5 pr-3 text-fog-300">{formatDay(p.date)}</td>
                {PANELS.map((s) => (
                  <td key={s} className="px-3 py-1.5 text-right text-fog-200">
                    {p[s]}
                  </td>
                ))}
                <td className="py-1.5 pl-3 text-right text-fog-300">{p.repos_scanned}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
