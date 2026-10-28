"use client";

import { useEffect } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";
import { Button } from "@/components/ui/primitives";

/**
 * What a crashed page shows instead of a blank screen.
 *
 * The message is deliberately generic: in production Next.js replaces the
 * error text with a digest anyway, and a stack trace is not something to show
 * a visitor. The digest is shown so a report can be matched to server logs.
 */
export function ErrorScreen({
  error,
  reset,
  homeHref = "/",
  homeLabel = "Back to the site",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
  homeLabel?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center px-5 py-16 text-center">
      <LogoMark size={34} className="mx-auto" />
      <p className="mt-8 font-mono text-[13px] text-[var(--color-sev-critical)]">Error</p>
      <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-fog-100">
        Something broke on this page
      </h1>
      <p className="mx-auto mt-3 max-w-sm text-[14px] leading-relaxed text-fog-400">
        Nothing you did was lost on the server. Try again, and if it keeps
        happening, reload the page.
      </p>
      {error.digest && (
        <p className="mt-3 font-mono text-[12px] text-fog-500">ref {error.digest}</p>
      )}
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Button variant="secondary" onClick={reset}>
          Try again
        </Button>
        <Link
          href={homeHref}
          className="text-[13.5px] text-fog-400 underline underline-offset-4 transition-colors hover:text-fog-200"
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
