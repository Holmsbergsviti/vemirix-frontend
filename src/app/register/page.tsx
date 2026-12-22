"use client";

import Link from "next/link";
import { takeReturnTo } from "@/lib/return-to";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/marketing/auth-shell";
import { Button, ErrorNote, Field } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";

/**
 * The server enforces 8–128 characters (`auth.py :: RegisterRequest`). The
 * extra checks here are advisory only — do not reject anything the API would
 * accept, or the form refuses a password the user can legitimately set.
 */
function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (pw.length > 128) return "Use at most 128 characters.";
  return null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwProblem = password ? passwordProblem(password) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (pwProblem) return;

    setBusy(true);
    setError(null);
    try {
      // Registering returns a session, so there is no separate sign-in.
      await api.auth.register({
        email,
        password,
        display_name: displayName || undefined,
      });
      router.push(takeReturnTo());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
      setBusy(false);
    }
  }


  /**
   * `/auth/github/authorize` returns `{ url, state }` as JSON rather than
   * redirecting, so the browser has to be sent onward manually.
   */
  async function startOAuth() {
    setOauthBusy(true);
    setError(null);
    try {
      await api.auth.startGithubOAuth();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach GitHub. Is the API running?",
      );
      setOauthBusy(false);
    }
  }

  return (
    <AuthShell
      title="Create your Vemirix account"
      subtitle="A personal workspace is created for you. Connect a repository and run a scan in about a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-iris-300 underline underline-offset-4 hover:text-iris-200">
            Sign in
          </Link>
        </>
      }
    >
      {/* `/auth/github/authorize` answers with JSON, not a redirect — so this
          fetches the consent URL and then navigates, rather than linking
          straight at the endpoint. */}
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        loading={oauthBusy}
        onClick={() => void startOAuth()}
      >
        <Icon.Github />
        Sign up with GitHub
      </Button>
      <p className="mt-2 text-center text-[12px] text-fog-500">
        Recommended — repository linking needs a GitHub grant anyway.
      </p>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-ink-800" />
        <span className="text-[12px] uppercase tracking-wider text-fog-500">or</span>
        <span className="h-px flex-1 bg-ink-800" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field
          label="Name"
          autoComplete="name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Optional"
        />
        <Field
          label="Work email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onBlur={() => setTouched(true)}
          hint="At least 8 characters. Mixed case with a digit is stronger."
          error={touched ? pwProblem ?? undefined : undefined}
        />

        {error && <ErrorNote>{error}</ErrorNote>}

        <Button type="submit" loading={busy} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-4 text-[12px] leading-relaxed text-fog-500">
        By creating an account you accept the{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-fog-300">terms</Link> and{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-fog-300">privacy policy</Link>, and
        confirm you are authorized to analyze the repositories you connect.
      </p>
    </AuthShell>
  );
}
