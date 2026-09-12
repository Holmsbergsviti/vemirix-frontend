"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthShell } from "@/components/marketing/auth-shell";
import { Button, ErrorNote, Field } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";

/** Mirrors a sensible reading of the backend's password policy. */
function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return "Use at least 10 characters.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw))
    return "Mix upper and lower case.";
  if (!/\d/.test(pw)) return "Include at least one digit.";
  return null;
}

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pwProblem = password ? passwordProblem(password) : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (pwProblem) return;

    setBusy(true);
    setError(null);
    try {
      await api.auth.register({
        email,
        password,
        display_name: displayName || undefined,
      });
      await api.auth.login(email, password);
      router.push("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
      setBusy(false);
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
      <a
        href={api.auth.githubAuthorizeUrl()}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-ink-800 text-sm font-medium text-fog-100 ring-1 ring-ink-700 transition-colors hover:bg-ink-750"
      >
        <Icon.Github />
        Sign up with GitHub
      </a>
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
          hint="At least 10 characters, mixed case, with a digit."
          error={touched ? pwProblem ?? undefined : undefined}
        />

        {error && <ErrorNote>{error}</ErrorNote>}

        <Button type="submit" loading={busy} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-4 text-[12px] leading-relaxed text-fog-500">
        By creating an account you confirm you are authorized to analyze the
        repositories you connect.
      </p>
    </AuthShell>
  );
}
