"use client";

import { useEffect, useState } from "react";
import { DomainsCard } from "@/components/app/domains-card";
import { PageHeader } from "@/components/app/shell";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  ErrorNote,
  Field,
  Skeleton,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { api } from "@/lib/api/endpoints";
import { API_BASE_URL, DEMO_MODE } from "@/lib/api/config";
import type { WorkspaceRole } from "@/lib/api/types";

const ROLE_TONE: Record<WorkspaceRole, "iris" | "neutral"> = {
  owner: "iris",
  admin: "iris",
  member: "neutral",
};

export default function SettingsPage() {
  const { user, workspace, refresh } = useSession();
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(user?.display_name ?? "");
  }, [user?.display_name]);

  const members = useAsync(
    () => api.workspaces.members(workspace!.id),
    [workspace?.id],
    { enabled: !!workspace?.id },
  );

  async function saveProfile() {
    setSaving(true);
    setError(null);
    try {
      await api.users.update({ display_name: displayName });
      await refresh();
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your profile, this workspace's members, and where this UI is pointed."
      />

      <div className="max-w-3xl space-y-6 px-5 py-6 sm:px-8">
        {error && <ErrorNote>{error}</ErrorNote>}

        <Card>
          <CardHeader title="Profile" subtitle="How you appear to your workspace" />
          <div className="space-y-4 p-5">
            <Field
              label="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
            />
            <Field
              label="Email"
              value={user?.email ?? "—"}
              disabled
              hint="Changing your sign-in email is not supported yet."
            />
            <div className="flex items-center gap-3">
              <Button loading={saving} onClick={() => void saveProfile()}>
                Save changes
              </Button>
              {saved && (
                <span className="flex items-center gap-1.5 text-[13px] text-[var(--color-sev-pass)]">
                  <Icon.Check width={15} height={15} />
                  Saved
                </span>
              )}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Workspace members"
            subtitle={workspace?.name}
            action={
              <Button variant="secondary" size="sm" disabled title="Invitations arrive with the team plan">
                <Icon.Plus width={15} height={15} />
                Invite
              </Button>
            }
          />
          {members.loading ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-11" />
              ))}
            </div>
          ) : members.error ? (
            <div className="p-5">
              <ErrorNote>{members.error}</ErrorNote>
            </div>
          ) : (
            <ul className="divide-y divide-ink-850">
              {(members.data ?? []).map((m) => (
                <li key={m.user_id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-800 text-[11.5px] font-semibold text-fog-300">
                    {(m.display_name ?? m.email ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] text-fog-100">
                      {m.display_name ?? m.email ?? "Unnamed member"}
                    </p>
                    {m.display_name && m.email && (
                      <p className="truncate text-[12px] text-fog-500">{m.email}</p>
                    )}
                  </div>
                  <Chip tone={ROLE_TONE[m.role]} className="capitalize">
                    {m.role}
                  </Chip>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {workspace?.id && <DomainsCard workspaceId={workspace.id} />}

        <Card>
          <CardHeader
            title="Connection"
            subtitle="Where this interface sends its requests"
          />
          <dl className="divide-y divide-ink-850">
            <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
              <dt className="text-[13px] text-fog-400">API base URL</dt>
              <dd className="truncate font-mono text-[12.5px] text-fog-100">
                {API_BASE_URL}/api/v1
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
              <dt className="text-[13px] text-fog-400">Mode</dt>
              <dd>
                {DEMO_MODE ? (
                  <Chip tone="iris">Demo data</Chip>
                ) : (
                  <Chip tone="pass">Live API</Chip>
                )}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 px-5 py-3.5">
              <dt className="text-[13px] text-fog-400">Workspace ID</dt>
              <dd className="font-mono text-[12.5px] text-fog-100">
                {workspace?.id ?? "—"}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="border-ink-800">
          <div className="flex items-start gap-3 p-5">
            <Icon.Lock width={17} height={17} className="mt-0.5 shrink-0 text-fog-400" />
            <div>
              <p className="text-[13.5px] font-medium text-fog-100">
                Session tokens
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-fog-400">
                Your access token is held in this browser and expires after 30
                minutes, refreshed silently while you work. Signing out clears it
                locally and asks the backend to invalidate the refresh token.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
