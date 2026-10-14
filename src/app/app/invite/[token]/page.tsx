"use client";

/**
 * Accepting a workspace invitation.
 *
 * Under /app so the sign-in guard applies: someone who opens the link signed
 * out is sent to log in or register, then brought back here.
 */
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/app/shell";
import { Button, ButtonLink, Card, ErrorNote, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { api } from "@/lib/api/endpoints";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { user, refresh, selectWorkspace } = useSession();
  const preview = useAsync(() => api.workspaces.previewInvite(token), [token]);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setJoining(true);
    setError(null);
    try {
      const workspace = await api.workspaces.acceptInvite(token);
      selectWorkspace(workspace.id);
      await refresh();
      router.push("/app");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join the workspace.");
      setJoining(false);
    }
  }

  const p = preview.data;

  return (
    <>
      <PageHeader title="Workspace invitation" />
      <div className="max-w-xl px-5 py-6 sm:px-8">
        <Card>
          <div className="space-y-4 p-6">
            {preview.loading ? (
              <>
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-full" />
              </>
            ) : preview.error ? (
              <>
                <ErrorNote>{preview.error}</ErrorNote>
                <ButtonLink href="/app" variant="secondary">
                  Go to dashboard
                </ButtonLink>
              </>
            ) : p ? (
              <>
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-iris-500/10 text-iris-300">
                    <Icon.Users width={19} height={19} />
                  </span>
                  <div>
                    <p className="text-[15px] font-medium text-fog-100">
                      Join {p.workspace_name}
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-fog-400">
                      {p.invited_by ? `${p.invited_by} invited ` : "You were invited "}
                      {p.email} as {p.role === "admin" ? "an admin" : "a member"}.
                      You are signed in as {user?.email ?? "this account"}.
                    </p>
                  </div>
                </div>
                {error && <ErrorNote>{error}</ErrorNote>}
                {p.already_member ? (
                  <div className="flex items-center gap-3">
                    <p className="text-[13px] text-fog-400">You are already a member.</p>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        selectWorkspace(p.workspace_id);
                        router.push("/app");
                      }}
                    >
                      Open workspace
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-3">
                    <Button loading={joining} onClick={() => void join()}>
                      Join workspace
                    </Button>
                    <ButtonLink href="/app" variant="secondary">
                      Not now
                    </ButtonLink>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </Card>
      </div>
    </>
  );
}
