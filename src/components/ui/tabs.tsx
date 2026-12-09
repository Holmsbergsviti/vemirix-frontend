"use client";

import Link from "next/link";
import { cx } from "@/lib/format";

export type TabItem<T extends string> = {
  value: T;
  label: string;
  count?: number;
  /** Shown as a small dot: something here wants attention. */
  alert?: boolean;
  /** Render as a link instead of a button (route-based tabs). */
  href?: string;
};

/**
 * Page-level tabs under a PageHeader. They stay at the top of the window
 * while the page scrolls, so switching view never needs a scroll back up.
 */
export function PageTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  right,
}: {
  tabs: TabItem<T>[];
  value: T;
  onChange?: (v: T) => void;
  ariaLabel: string;
  /** Extra controls at the right end of the bar. */
  right?: React.ReactNode;
}) {
  return (
    <div id="page-tabs" className="sticky top-14 z-10 flex items-center gap-3 border-b border-ink-850 bg-ink-950/95 px-5 backdrop-blur sm:px-8 lg:top-12">
      <div role="tablist" aria-label={ariaLabel} className="thin-scroll -mb-px flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {tabs.map((t) => {
          const active = t.value === value;
          const cls = cx(
            "inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-[13.5px] font-medium transition-colors",
            active
              ? "border-iris-400 text-fog-100"
              : "border-transparent text-fog-400 hover:border-ink-700 hover:text-fog-200",
          );
          const body = (
            <>
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cx(
                    "rounded-full px-1.5 py-px text-[11.5px] tabular-nums",
                    active ? "bg-ink-750 text-fog-200" : "bg-ink-850 text-fog-500",
                  )}
                >
                  {t.count}
                </span>
              )}
              {t.alert && <span className="size-1.5 rounded-full bg-[var(--color-sev-critical)]" aria-hidden="true" />}
            </>
          );
          return t.href ? (
            <Link key={t.value} href={t.href} role="tab" aria-selected={active} className={cls}>
              {body}
            </Link>
          ) : (
            <button key={t.value} role="tab" aria-selected={active} onClick={() => onChange?.(t.value)} className={cls}>
              {body}
            </button>
          );
        })}
      </div>
      {right && <div className="hidden shrink-0 items-center gap-2 py-2 md:flex">{right}</div>}
    </div>
  );
}
