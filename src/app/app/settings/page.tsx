"use client";

import { useEffect, useState } from "react";
import { DomainsCard } from "@/components/app/domains-card";
import { WebhookCard } from "@/components/app/webhook-card";
import { ActivityCard } from "@/components/app/activity-card";
import { MembersCard } from "@/components/app/members-card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { PageHeader } from "@/components/app/shell";
import {
  Button,
  Card,
  CardHeader,
  Chip,
  ErrorNote,
  Field,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { PageTabs } from "@/components/ui/tabs";
import { useQueryState } from "@/lib/use-query-state";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api/endpoints";
import { API_BASE_URL } from "@/lib/api/config";
import { useDemo } from "@/lib/demo";

type SettingsTab = "account" | "team" | "domains" | "alerts" | "activity" | "connection";
const SETTINGS_TABS: readonly SettingsTab[] = [
  "account", "team", "domains", "alerts", "activity", "connection",
];

export default function SettingsPage() {
  const { user, workspace, refresh, signOut } = useSession();
  const [tab, setTab] = useQueryState<SettingsTab>("tab", "account", SETTINGS_TABS);
  const confirm = useConfirm();
  const [signingOutAll, setSigningOutAll] = useState(false);

  async function signOutEverywhere() {
    const ok = await confirm({
      title: "Sign out everywhere?",
      message:
        "Every browser and device signed in to this account is signed out, including this one.",
      confirmLabel: "Sign out everywhere",
      tone: "danger",
    });
    if (!ok) return;
    setSigningOutAll(true);
    setError(null);
    try {
      await signOut({ everywhere: true });
    } catch (e) {
      setError(
        e instanceof Error
          ? `Other devices were not signed out: ${e.message}`
          : "Other devices were not signed out.",
      );
      setSigningOutAll(false);
    }
  }
  const demo = useDemo();
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(user?.display_name ?? "");
  }, [user?.display_name]);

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
      <PageHeader title="Settings" />

      <PageTabs<SettingsTab>
        ariaLabel="Settings sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "account", label: "Account" },
          { value: "team", label: "Team" },
          { value: "domains", label: "Domains" },
          { value: "alerts", label: "Alerts" },
          { value: "activity", label: "Activity" },
          { value: "connection", label: "Connection" },
        ]}
      />

      <div className="max-w-3xl space-y-6 px-5 py-6 sm:px-8">
        {error && <ErrorNote>{error}</ErrorNote>}

        {tab === "account" && (
        <>
        <Card>
          <CardHeader title="Profile" />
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
              hint="Can't be changed yet."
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
            title="Sessions"
            subtitle="Sign out on all devices."
            action={
              <Button
                variant="danger"
                size="sm"
                loading={signingOutAll}
                onClick={() => void signOutEverywhere()}
              >
                Sign out everywhere
              </Button>
            }
          />
        </Card>

        <Card className="border-ink-800">
          <div className="flex items-start gap-3 p-5">
            <Icon.Lock width={17} height={17} className="mt-0.5 shrink-0 text-fog-400" />
            <div>
              <p className="text-[13.5px] font-medium text-fog-100">
                Session tokens
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-fog-400">
                Kept in this browser, renewed every 30 minutes while you work,
                cleared when you sign out.
              </p>
            </div>
          </div>
        </Card>
        </>
        )}

        {tab === "team" && workspace?.id && <MembersCard workspaceId={workspace.id} />}

        {tab === "domains" && workspace?.id && <DomainsCard workspaceId={workspace.id} />}

        {tab === "alerts" && workspace?.id && <WebhookCard workspaceId={workspace.id} />}

        {tab === "activity" && workspace?.id && (
          <ActivityCard workspaceId={workspace.id} role={workspace.role} />
        )}

        {tab === "connection" && (
        <Card>
          <CardHeader title="Connection" />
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
                {demo ? (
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
        )}
      </div>
    </>
  );
}
