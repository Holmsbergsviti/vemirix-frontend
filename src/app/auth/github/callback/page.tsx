"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { takeReturnTo } from "@/lib/return-to";
import { useRouter, useSearchParams } from "next/navigation";
import { LogoMark } from "@/components/ui/logo";
import { Spinner, ErrorNote, ButtonLink } from "@/components/ui/primitives";
import { api } from "@/lib/api/endpoints";

function CallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  // A GitHub code can be exchanged once. React runs effects twice in
  // development, and the second exchange failed and showed an error even
  // though the first had signed the person in.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const code = params.get("code");
    const state = params.get("state");
    const oauthError = params.get("error_description") ?? params.get("error");

    if (oauthError) {
      setError(oauthError);
      return;
    }
    if (!code) {
      setError("GitHub did not return an authorization code.");
      return;
    }
    if (!state) {
      setError(
        "GitHub did not return the state parameter. For safety this sign-in was not completed.",
      );
      return;
    }

    api.auth
      .exchangeGithubCode(code, state)
      .then(() => router.replace(takeReturnTo()))
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : "Could not complete sign-in."),
      );
  }, [params, router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 px-5 text-center">
      <LogoMark size={34} />

      {error ? (
        <div className="w-full max-w-sm space-y-4">
          <ErrorNote>{error}</ErrorNote>
          <ButtonLink href="/login" variant="secondary" className="w-full">
            Back to sign in
          </ButtonLink>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2.5 text-fog-300">
            <Spinner />
            <span className="text-sm">Completing GitHub sign-in…</span>
          </div>
          <p className="max-w-xs text-[12.5px] text-fog-500">
            Exchanging the authorization code for a session. This usually takes a
            second.
          </p>
        </>
      )}
    </div>
  );
}

export default function GithubCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}
