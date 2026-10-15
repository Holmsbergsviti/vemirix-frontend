import type { Metadata } from "next";
import { Card, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { CHANGELOG, type ChangeKind } from "@/lib/changelog";
import { cx } from "@/lib/format";

export const metadata: Metadata = {
  title: "What's new",
  description: "Recent changes and improvements to Vemirix.",
};

const KIND: Record<ChangeKind, { label: string; className: string }> = {
  new: {
    label: "New",
    className:
      "bg-[color-mix(in_srgb,var(--color-iris-500)_15%,transparent)] text-iris-300 ring-[color-mix(in_srgb,var(--color-iris-500)_32%,transparent)]",
  },
  improved: {
    label: "Improved",
    className:
      "bg-[color-mix(in_srgb,var(--color-sev-low)_13%,transparent)] text-[var(--color-sev-low)] ring-[color-mix(in_srgb,var(--color-sev-low)_30%,transparent)]",
  },
  fixed: {
    label: "Fixed",
    className:
      "bg-[color-mix(in_srgb,var(--color-sev-pass)_13%,transparent)] text-[var(--color-sev-pass)] ring-[color-mix(in_srgb,var(--color-sev-pass)_30%,transparent)]",
  },
};

function formatDay(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function ChangelogPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
      <header>
        <Chip tone="iris">
          <Icon.Sparkles width={13} height={13} />
          Changelog
        </Chip>
        <h1 className="mt-5 text-[clamp(2rem,4.5vw,2.9rem)] font-semibold leading-tight tracking-[-0.03em] text-fog-100">
          What&apos;s new
        </h1>
        <p className="mt-5 text-[16px] leading-relaxed text-fog-300">
          Recent changes to Vemirix, newest first.
        </p>
      </header>

      <ol className="mt-14 space-y-12">
        {CHANGELOG.map((day) => (
          <li key={day.date} className="sm:grid sm:grid-cols-[9rem_1fr] sm:gap-6">
            <h2 className="text-[13px] font-medium text-fog-500 sm:pt-5">
              <time dateTime={day.date}>{formatDay(day.date)}</time>
            </h2>
            <ul className="mt-3 space-y-3 sm:mt-0">
              {day.changes.map((c) => (
                <li key={c.title}>
                  <Card className="p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cx(
                          "rounded-md px-1.5 py-0.5 ring-1 text-[11px] font-medium uppercase tracking-wider",
                          KIND[c.kind].className,
                        )}
                      >
                        {KIND[c.kind].label}
                      </span>
                      <p className="text-[14.5px] font-medium text-fog-100">{c.title}</p>
                    </div>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-fog-400">{c.body}</p>
                  </Card>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
