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
  other: "Other",
};

/** Mirrors `app/ai/risk_score.py :: _label` exactly. */
export function riskLabel(score: number): RiskLabel {
  if (score >= 80) return "Critical";
  if (score >= 60) return "High";
  if (score >= 40) return "Moderate";
  if (score >= 20) return "Low";
  return "Minimal";
}

export function riskColor(score: number): string {
  if (score >= 80) return "var(--color-sev-critical)";
  if (score >= 60) return "var(--color-sev-high)";
  if (score >= 40) return "var(--color-sev-medium)";
  if (score >= 20) return "var(--color-sev-low)";
  return "var(--color-sev-pass)";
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
