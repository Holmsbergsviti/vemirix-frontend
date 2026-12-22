"use client";

/** Shared UI primitives: button, card, chips, inputs, states. */
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cx } from "@/lib/format";
import { SEVERITY_STYLES } from "@/lib/severity";
import type { Severity } from "@/lib/api/types";

// ── Button ─────────────────────────────────────────────────────────────────

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-[linear-gradient(180deg,#8f80ff_0%,#6a56f0_100%)] text-white ring-1 ring-inset ring-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.28),0_1px_2px_rgba(0,0,0,0.4),0_10px_28px_-12px_rgba(124,107,255,0.95)] hover:brightness-110 hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),0_1px_2px_rgba(0,0,0,0.4),0_14px_34px_-12px_rgba(124,107,255,1)] active:brightness-95",
  secondary:
    "bg-white/[0.045] text-fog-100 ring-1 ring-inset ring-white/10 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_1px_2px_rgba(0,0,0,0.3)] hover:bg-white/[0.08] hover:ring-white/15",
  ghost: "text-fog-300 hover:text-fog-100 hover:bg-white/[0.05]",
  danger:
    "bg-[color-mix(in_srgb,var(--color-sev-critical)_16%,transparent)] text-[var(--color-sev-critical)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-critical)_38%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-sev-critical)_24%,transparent)]",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-[15px] gap-2",
};

const BUTTON_BASE =
  "inline-flex items-center justify-center rounded-lg font-medium tracking-[-0.005em] transition-[background-color,box-shadow,filter,color] duration-200 disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={cx(BUTTON_BASE, VARIANTS[variant], SIZES[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Spinner className="mr-0.5" />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  external,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  const classes = cx(BUTTON_BASE, VARIANTS[variant], SIZES[size], className);
  if (external) {
    return (
      <a href={href} className={classes} rel="noreferrer noopener">
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

// ── Feedback ───────────────────────────────────────────────────────────────

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cx("animate-spin", className)}
      width={15}
      height={15}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("sweep rounded-md bg-ink-800", className)} />;
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] border border-dashed border-white/[0.09] bg-white/[0.012] px-6 py-14 text-center">
      {icon && (
        <div className="flex size-11 items-center justify-center rounded-xl bg-ink-800 text-fog-300 ring-1 ring-inset ring-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          {icon}
        </div>
      )}
      <h3 className="text-[15px] font-medium text-fog-100">{title}</h3>
      {body && <p className="max-w-sm text-sm leading-relaxed text-fog-400">{body}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-lg bg-[color-mix(in_srgb,var(--color-sev-critical)_10%,transparent)] px-3.5 py-2.5 text-sm text-[var(--color-sev-critical)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-critical)_28%,transparent)]"
    >
      {children}
    </div>
  );
}

// ── Surfaces ───────────────────────────────────────────────────────────────

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        "surface rounded-[var(--radius-card)] backdrop-blur-[2px]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-fog-100">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-fog-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ── Chips ──────────────────────────────────────────────────────────────────

export function Chip({
  children,
  className,
  tone = "neutral",
}: {
  children: ReactNode;
  className?: string;
  tone?: "neutral" | "iris" | "pass";
}) {
  const tones = {
    neutral: "bg-ink-800 text-fog-300 ring-1 ring-ink-700",
    iris: "bg-[color-mix(in_srgb,var(--color-iris-500)_14%,transparent)] text-iris-200 ring-1 ring-inset ring-[color-mix(in_srgb,var(--color-iris-400)_34%,transparent)] shadow-[0_0_24px_-6px_rgba(124,107,255,0.55)]",
    pass: "bg-[color-mix(in_srgb,var(--color-sev-pass)_13%,transparent)] text-[var(--color-sev-pass)] ring-1 ring-[color-mix(in_srgb,var(--color-sev-pass)_30%,transparent)]",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * Severity chip. Carries a filled dot as well as colour, so severity survives
 * greyscale printing and colour-vision deficiency.
 */
export function SeverityChip({
  severity,
  className,
}: {
  severity: Severity;
  className?: string;
}) {
  const s = SEVERITY_STYLES[severity];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-wide",
        s.chip,
        className,
      )}
    >
      <span className={cx("size-1.5 rounded-full", s.fill)} />
      {s.label}
    </span>
  );
}

// ── Inputs ─────────────────────────────────────────────────────────────────

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Field({ label, hint, error, id, className, ...rest }: FieldProps) {
  const inputId = id ?? `f-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-[13px] font-medium text-fog-300">
        {label}
      </label>
      <input
        id={inputId}
        className={cx(
          "h-10 w-full rounded-lg border border-white/[0.08] bg-ink-900 px-3 text-sm text-fog-100 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] placeholder:text-fog-500",
          "transition-colors focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25",
          error && "border-[var(--color-sev-critical)]",
          className,
        )}
        {...rest}
      />
      {error ? (
        <p className="text-[12.5px] text-[var(--color-sev-critical)]">{error}</p>
      ) : hint ? (
        <p className="text-[12.5px] text-fog-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cx("relative", className)}>
      <svg
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fog-500"
        width={15}
        height={15}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-3.6-3.6" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder ?? "Search"}
        className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-900 pl-9 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] pr-3 text-sm text-fog-100 placeholder:text-fog-500 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25"
      />
    </div>
  );
}

/** A segmented filter row. Buttons, not a select — the options are few and hot. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-0.5 rounded-lg border border-white/[0.07] bg-ink-900 p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)]"
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cx(
              "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12.5px] font-medium transition-colors",
              active
                ? "bg-ink-750 text-fog-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_1px_2px_rgba(0,0,0,0.4)]"
                : "text-fog-400 hover:text-fog-200",
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={cx("tabular-nums", active ? "text-fog-300" : "text-fog-500")}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
