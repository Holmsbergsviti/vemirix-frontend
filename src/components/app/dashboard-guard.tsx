"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { rememberReturnTo } from "@/lib/return-to";
import { SessionProvider, useSession } from "@/lib/session";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { AppShell } from "@/components/app/shell";
import { LogoMark } from "@/components/ui/logo";
import { ButtonLink, ErrorNote, Spinner } from "@/components/ui/primitives";

/**
 * The dashboard is a client-rendered shell (mounted by `app/app/layout.tsx`).
 *
 * The backend authenticates with a bearer token held in the browser, so there
 * is no session for the server to read and nothing useful to prerender behind
 * the guard. Marketing pages stay static; this subtree does not.
 */
function Guard({ children }: { children: React.ReactNode }) {
  const { status, error } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous" && !error) {
      rememberReturnTo(window.location.pathname + window.location.search);
      router.replace("/login");
    }
  }, [status, error, router]);

  if (status === "loading") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
        <LogoMark size={30} />
        <Spinner />
      </div>
    );
  }

  if (status === "anonymous") {
    return (
      <div className="flex min-h-dvh items-center justify-center px-5">
        <div className="w-full max-w-md space-y-4 text-center">
          <LogoMark size={30} className="mx-auto" />
          {error ? (
            <>
              <ErrorNote>{error}</ErrorNote>
              <p className="text-[13px] leading-relaxed text-fog-400">
                The dashboard could not load your session. If you are running
                locally, check that the API is up and that{" "}
                <code className="font-mono text-fog-200">
                  NEXT_PUBLIC_API_BASE_URL
                </code>{" "}
                points at it.
              </p>
              <ButtonLink href="/login" variant="secondary">
                Back to sign in
              </ButtonLink>
            </>
          ) : (
            <p className="text-sm text-fog-400">Redirecting to sign in…</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <ConfirmProvider>
      <AppShell>{children}</AppShell>
    </ConfirmProvider>
  );
}

export function DashboardGuard({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <Guard>{children}</Guard>
    </SessionProvider>
  );
}
