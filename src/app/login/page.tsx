"use client";

import Link from "next/link";
import { takeReturnTo } from "@/lib/return-to";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/marketing/auth-shell";
import { Button, ErrorNote, Field } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import { DEMO_MODE } from "@/lib/api/config";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(DEMO_MODE ? "you@example.com" : "");
  const [password, setPassword] = useState(DEMO_MODE ? "demo-password" : "");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.auth.login(email, password);
      router.push(takeReturnTo());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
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
      title="Sign in to Vemirix"
      subtitle="Pick up where your last scan left off."
      footer={
        <>
          No account yet?{" "}
          <Link href="/register" className="text-iris-300 underline underline-offset-4 hover:text-iris-200">
            Create one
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
        Continue with GitHub
      </Button>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-ink-800" />
        <span className="text-[12px] uppercase tracking-wider text-fog-500">or</span>
        <span className="h-px flex-1 bg-ink-800" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
        />

        <div className="relative">
          <Field
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 top-[30px] text-fog-500 transition-colors hover:text-fog-300"
          >
            {showPassword ? <Icon.EyeOff /> : <Icon.Eye />}
          </button>
        </div>

        {error && <ErrorNote>{error}</ErrorNote>}

        <Button type="submit" loading={busy} className="w-full">
          Sign in
        </Button>
      </form>

      {DEMO_MODE && (
        <p className="mt-4 rounded-lg border border-ink-750 bg-ink-850 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-fog-400">
          Demo mode is on — any credentials will sign you in and the dashboard is
          served from fixtures. Set{" "}
          <code className="font-mono text-fog-200">NEXT_PUBLIC_DEMO_MODE=false</code>{" "}
          to talk to a real backend.
        </p>
      )}
    </AuthShell>
  );
}
