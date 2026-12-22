import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

/** Split layout shared by sign-in and registration. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="relative grid min-h-dvh lg:grid-cols-2">
      <div className="aurora opacity-70 lg:hidden" />

      <div className="relative z-10 flex flex-col justify-center px-5 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <Logo />
          <h1 className="text-sheen mt-10 text-[30px] font-semibold tracking-[-0.035em]">
            {title}
          </h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-fog-400">{subtitle}</p>

          <div className="mt-8">{children}</div>

          <p className="mt-8 text-[13.5px] text-fog-400">{footer}</p>
        </div>
      </div>

      {/* Right pane — quiet, factual, no stock imagery. */}
      <aside className="relative hidden overflow-hidden border-l border-white/[0.06] bg-ink-900/50 lg:block">
        <div className="aurora" />
        <div className="grid-veil" />
        <div className="relative flex h-full flex-col justify-center px-16">
          <blockquote className="max-w-md">
            <p className="text-sheen text-[24px] font-medium leading-snug tracking-[-0.02em]">
              A scanner that reports four hundred findings has not told you
              anything. It has moved the work.
            </p>
            <footer className="mt-6 text-[13.5px] text-fog-500">
              The premise Vemirix is built on
            </footer>
          </blockquote>

          <dl className="mt-14 grid max-w-md grid-cols-3 gap-6 border-t border-ink-800 pt-8">
            {[
              ["3", "scanners, one schema"],
              ["0–100", "deterministic score"],
              ["0", "code executed"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="text-[22px] font-semibold tabular-nums text-fog-100">{v}</dt>
                <dd className="mt-1 text-[12.5px] leading-snug text-fog-500">{l}</dd>
              </div>
            ))}
          </dl>

          <p className="absolute bottom-8 left-16 right-16 text-[12.5px] text-fog-500">
            Defensive analysis on repositories you are authorized to access.{" "}
            <Link href="/security" className="underline underline-offset-4 hover:text-fog-300">
              Security posture
            </Link>
          </p>
        </div>
      </aside>
    </div>
  );
}
