/**
 * Severity and risk presentation.
 *
 * Colour carries meaning in this product, so it is defined once, here, and
 * never chosen ad hoc in a component. Every severity also gets a shape or a
 * label alongside its colour — colour alone fails for the ~4% of users with a
 * red/green deficiency, and severity is exactly the signal they must not miss.
 */
import type { Category, RiskLabel, Severity } from "./api/types";

export const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

interface SeverityStyle {
  label: string;
  /** Text colour class. */
  fg: string;
  /** Chip background + border. */
  chip: string;
  /** Solid fill for bars and dots. */
  fill: string;
  hex: string;
}

export const SEVERITY_STYLES: Record<Severity, SeverityStyle> = {
  critical: {
    label: "Critical",
    fg: "text-[var(--color-sev-critical)]",
    chip: "bg-[color-mix(in_srgb,var(--color-sev-critical)_14%,transparent)] text-[var(--color-sev-critical)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-critical)_35%,transparent)]",
    fill: "bg-[var(--color-sev-critical)]",
    hex: "#ff5468",
  },
  high: {
    label: "High",
    fg: "text-[var(--color-sev-high)]",
    chip: "bg-[color-mix(in_srgb,var(--color-sev-high)_14%,transparent)] text-[var(--color-sev-high)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-high)_35%,transparent)]",
    fill: "bg-[var(--color-sev-high)]",
    hex: "#ff8f43",
  },
  medium: {
    label: "Medium",
    fg: "text-[var(--color-sev-medium)]",
    chip: "bg-[color-mix(in_srgb,var(--color-sev-medium)_14%,transparent)] text-[var(--color-sev-medium)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-medium)_35%,transparent)]",
    fill: "bg-[var(--color-sev-medium)]",
    hex: "#f2c14e",
  },
  low: {
    label: "Low",
    fg: "text-[var(--color-sev-low)]",
    chip: "bg-[color-mix(in_srgb,var(--color-sev-low)_14%,transparent)] text-[var(--color-sev-low)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-low)_35%,transparent)]",
    fill: "bg-[var(--color-sev-low)]",
    hex: "#5aa9f0",
  },
  info: {
    label: "Info",
    fg: "text-[var(--color-sev-info)]",
    chip: "bg-[color-mix(in_srgb,var(--color-sev-info)_14%,transparent)] text-[var(--color-sev-info)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-info)_35%,transparent)]",
    fill: "bg-[var(--color-sev-info)]",
    hex: "#8892a6",
  },
};

export const CATEGORY_LABELS: Record<Category, string> = {
  secrets: "Secrets",
  dependencies: "Dependencies",
  sast: "Static analysis",
  configuration: "Configuration",
  auth: "Auth",
  logic: "Business logic",
  other: "Other",
};

/** Open-finding counts as the scan endpoints send them. */
export interface SeverityCounts {
  critical_count?: number | null;
  high_count?: number | null;
  medium_count?: number | null;
  low_count?: number | null;
}

const BAND_ORDER: RiskLabel[] = ["Minimal", "Low", "Moderate", "High", "Critical"];

/** The most a band may say given the worst severity present. */
function bandCap(counts: SeverityCounts): RiskLabel {
  if (counts.critical_count) return "Critical";
  if (counts.high_count) return "High";
  if (counts.medium_count) return "Moderate";
  if (counts.low_count) return "Low";
  return "Minimal";
}

/**
 * Mirrors `app/ai/risk_score.py :: band_for_score` exactly: the score's band,
 * capped at the worst severity when counts are known, so six highs scoring 91
 * read "High", not "Critical" over "0 critical". Only the label is capped.
 */
export function riskLabel(score: number, counts?: SeverityCounts | null): RiskLabel {
  let band: RiskLabel = "Minimal";
  if (score >= 80) band = "Critical";
  else if (score >= 60) band = "High";
  else if (score >= 40) band = "Moderate";
  else if (score >= 20) band = "Low";
  if (!counts) return band;
  const cap = bandCap(counts);
  return BAND_ORDER.indexOf(band) <= BAND_ORDER.indexOf(cap) ? band : cap;
}

const BAND_COLOR: Record<RiskLabel, string> = {
  Critical: "var(--color-sev-critical)",
  High: "var(--color-sev-high)",
  Moderate: "var(--color-sev-medium)",
  Low: "var(--color-sev-low)",
  Minimal: "var(--color-sev-pass)",
};

export function riskColor(score: number, counts?: SeverityCounts | null): string {
  return BAND_COLOR[riskLabel(score, counts)];
}

/**
 * Confidence presentation.
 *
 * The API returns one of exactly three values — 0.95, 0.75 or 0.55 — which are
 * the scanner's own high / medium / low judgement (`docs/api.md`). Rendering
 * "0.95" invites the reader to treat it as a measured probability, which it is
 * not. A band is the honest presentation of a three-valued field.
 *
 * Before 2026-09-20 every finding carried 0.80, because the backend mapping
 * function was never called. A UI showing two decimal places of a constant is
 * why this is worth stating.
 */
export type ConfidenceBand = "High" | "Medium" | "Low";

export function confidenceBand(confidence: number): ConfidenceBand {
  if (confidence >= 0.9) return "High";
  if (confidence >= 0.65) return "Medium";
  return "Low";
}
