import { riskColor, riskLabel, type SeverityCounts } from "@/lib/severity";
import { cx } from "@/lib/format";

/**
 * The 0–100 risk score as an arc.
 *
 * A radial gauge is usually the wrong chart — it spends a lot of space on one
 * number. It earns its place here because that number is the product's headline
 * output, it has a fixed 0–100 domain, and the banded colour communicates
 * "where in the range" faster than a bare numeral.
 */
export function RiskGauge({
  score,
  size = 148,
  label,
  counts,
}: {
  score: number | null;
  size?: number;
  label?: string;
  /** Severity counts of the same scan: cap the band at the worst one. */
  counts?: SeverityCounts | null;
}) {
  const value = score ?? 0;
  const stroke = size < 110 ? 8 : 10;
  const r = (size - stroke) / 2 - 2;
  const c = 2 * Math.PI * r;
  // 270° sweep, opening at the bottom.
  const arcFraction = 0.75;
  const dash = c * arcFraction;
  const filled = dash * (value / 100);
  const color = score === null ? "var(--color-ink-600)" : riskColor(value, counts);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        score === null
          ? "No risk score yet"
          : `Risk score ${value} out of 100, ${riskLabel(value, counts)}`
      }
    >
      <svg width={size} height={size} className="-rotate-[225deg]">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-ink-800)"
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${filled} ${c}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 700ms cubic-bezier(0.16,1,0.3,1)" }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cx("font-semibold tabular-nums leading-none")}
          style={{ fontSize: size * 0.28, color }}
        >
          {score === null ? "—" : value}
        </span>
        <span
          className="mt-1.5 text-[11px] font-medium uppercase tracking-wider text-fog-400"
          style={{ fontSize: Math.max(10, size * 0.075) }}
        >
          {label ?? (score === null ? "not scanned" : riskLabel(value, counts))}
        </span>
      </div>
    </div>
  );
}

/** Compact horizontal variant for table rows. */
export function RiskBar({
  score,
  counts,
}: {
  score: number | null;
  counts?: SeverityCounts | null;
}) {
  if (score === null) {
    return <span className="text-[13px] text-fog-500">—</span>;
  }
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-ink-800">
        <div
          className="h-full rounded-full"
          style={{ width: `${score}%`, background: riskColor(score, counts) }}
        />
      </div>
      <span
        className="w-6 text-[13px] font-medium tabular-nums"
        style={{ color: riskColor(score, counts) }}
      >
        {score}
      </span>
    </div>
  );
}
