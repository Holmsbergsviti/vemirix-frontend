/**
 * A tiny risk-over-time line for a list row. Lower is better, so a line that
 * ends below where it started is drawn green and one that ends higher, red.
 * Needs two points; with fewer it draws nothing.
 */
export function Sparkline({
  points,
  width = 56,
  height = 18,
}: {
  points: number[];
  width?: number;
  height?: number;
}) {
  if (points.length < 2) return null;
  const pad = 2;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(max - min, 8); // a flat history stays a flat line
  const x = (i: number) => pad + (i * (width - pad * 2)) / (points.length - 1);
  const y = (v: number) => height - pad - ((v - min) * (height - pad * 2)) / span;
  const d = points.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const first = points[0];
  const last = points[points.length - 1];
  const tone =
    last < first ? "var(--color-sev-pass)" : last > first ? "var(--color-sev-high)" : "var(--color-fog-500)";
  const word = last < first ? "down" : last > first ? "up" : "flat";
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Risk ${word} over the last ${points.length} scans: ${points.join(", ")}`}
    >
      <title>{`Risk over the last ${points.length} scans: ${points.join(" → ")}`}</title>
      <path d={d} fill="none" stroke={tone} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(points.length - 1)} cy={y(last)} r={2} fill={tone} />
    </svg>
  );
}
