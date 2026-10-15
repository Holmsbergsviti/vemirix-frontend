"use client";

/**
 * Workspace members and invitations, as a settings card.
 *
 * Inviting someone who already has an account adds them at once. Anyone else
 * gets a link: Vemirix does not send email, so the link is shown here once,
 * to copy and send however you like. It is single-use and lasts a week;
 * inviting the same address again replaces it.
 */
import { useState } from "react";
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
import { useConfirm } from "@/components/ui/confirm-dialog";
import { api } from "@/lib/api/endpoints";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import type { WorkspaceInvite, WorkspaceMember, WorkspaceRole } from "@/lib/api/types";

type InviteRole = Exclude<WorkspaceRole, "owner">;

const ROLE_TONE: Record<WorkspaceRole, "iris" | "neutral"> = {
  owner: "iris",
  admin: "iris",
  member: "neutral",
};

const SELECT =
  "h-10 rounded-lg border border-ink-700 bg-ink-850 px-3 text-sm text-fog-100 focus:border-iris-500 focus:outline-none focus:ring-2 focus:ring-iris-500/25";

function shortDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function CreatedLink({ invite, onDone }: { invite: WorkspaceInvite; onDone: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.url ?? "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked; the link is selectable */
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-iris-500/30 bg-iris-500/5 p-4">
      <p className="text-[13px] text-fog-200">
        {invite.email} has no Vemirix account yet. Send them this link. It works
        once, until {shortDate(invite.expires_at)}, and is only shown now.
      </p>
      <div className="flex items-stretch gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-ink-750 bg-ink-900 px-3 py-2 font-mono text-[12.5px] text-fog-200">
          {invite.url}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="flex w-[74px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-ink-750 bg-ink-850 text-[12px] text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
        >
          {copied ? (
            <>
              <Icon.Check width={13} height={13} /> Copied
            </>
          ) : (
            <>
              <Icon.Copy width={13} height={13} /> Copy
            </>
          )}
        </button>
      </div>
      <button
        type="button"
        onClick={onDone}
        className="text-[12.5px] text-fog-400 hover:text-fog-200"
      >
        Done
      </button>
    </div>
  );
}

function MemberRow({
  member,
  canManage,
  isSelf,
  onChanged,
  onError,
}: {
  member: WorkspaceMember;
  canManage: boolean;
  isSelf: boolean;
  onChanged: () => void;
  onError: (message: string) => void;
}) {
  const { workspace, refresh } = useSession();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const isOwner = member.role === "owner";

  async function changeRole(role: InviteRole) {
    if (!workspace) return;
    setBusy(true);
    try {
      await api.workspaces.updateRole(workspace.id, member.user_id, role);
      onChanged();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not change the role.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!workspace) return;
    const name = member.display_name ?? member.email ?? "this member";
    const ok = await confirm(
      isSelf
        ? {
            title: `Leave ${workspace.name}?`,
            message: "You will lose access to its repositories and scans.",
            confirmLabel: "Leave",
            tone: "danger",
          }
        : {
            title: `Remove ${name}?`,
            message: `They will lose access to ${workspace.name}.`,
            confirmLabel: "Remove",
            tone: "danger",
          },
    );
    if (!ok) return;
    setBusy(true);
    try {
      await api.workspaces.removeMember(workspace.id, member.user_id);
      if (isSelf) await refresh();
      else onChanged();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Could not remove the member.");
      setBusy(false);
    }
  }

  return (
    <li className="flex items-center gap-3 px-5 py-3.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink-800 text-[11.5px] font-semibold text-fog-300">
        {(member.display_name ?? member.email ?? "?").slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] text-fog-100">
          {member.display_name ?? member.email ?? "Unnamed member"}
          {isSelf && <span className="text-fog-500"> (you)</span>}
        </p>
        {member.display_name && member.email && (
          <p className="truncate text-[12px] text-fog-500">{member.email}</p>
        )}
      </div>
      {canManage && !isOwner && !isSelf ? (
        <select
          aria-label={`Role for ${member.email ?? member.user_id}`}
          value={member.role}
          disabled={busy}
          onChange={(e) => void changeRole(e.target.value as InviteRole)}
          className={`${SELECT} h-8 text-[12.5px]`}
        >
          <option value="member">Member</option>
          <option value="admin">Admin</option>
        </select>
      ) : (
        <Chip tone={ROLE_TONE[member.role]} className="capitalize">
          {member.role}
        </Chip>
      )}
      {!isOwner && (canManage || isSelf) && (
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => void remove()}>
          {isSelf ? "Leave" : "Remove"}
        </Button>
      )}
    </li>
  );
}

export function MembersCard({ workspaceId }: { workspaceId: string }) {
  const { user, workspace } = useSession();
  const canManage = workspace?.role === "owner" || workspace?.role === "admin";

  const members = useAsync(() => api.workspaces.members(workspaceId), [workspaceId]);
  const invites = useAsync(
    () => api.workspaces.invites(workspaceId),
    [workspaceId],
    { enabled: canManage },
  );

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("member");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [created, setCreated] = useState<WorkspaceInvite | null>(null);

  async function invite() {
    const value = email.trim();
    if (!value) return;
    setSending(true);
    setError(null);
    setNotice(null);
    setCreated(null);
    try {
      const result = await api.workspaces.createInvite(workspaceId, value, role);
      setEmail("");
      if (result.member) {
        setNotice(`${result.member.email ?? value} already had an account and was added.`);
        members.reload();
      } else if (result.invite) {
        setCreated(result.invite);
        invites.reload();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The invitation could not be sent.");
    } finally {
      setSending(false);
    }
  }

  async function revoke(inviteId: string) {
    try {
      await api.workspaces.revokeInvite(workspaceId, inviteId);
      invites.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not revoke the invitation.");
    }
  }

  const pending = canManage ? (invites.data ?? []) : [];

  return (
    <Card>
      <CardHeader title="Workspace members" subtitle={workspace?.name} />

      {canManage && (
        <div className="space-y-3 border-b border-ink-850 px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field
                label="Invite by email"
                type="email"
                placeholder="teammate@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void invite();
                }}
              />
            </div>
            <label htmlFor="invite-role" className="sr-only">
              Role
            </label>
            <select
              id="invite-role"
              value={role}
              onChange={(e) => setRole(e.target.value as InviteRole)}
              className={SELECT}
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
            <Button onClick={() => void invite()} disabled={sending || !email.trim()}>
              <Icon.Plus width={15} height={15} />
              {sending ? "Inviting…" : "Invite"}
            </Button>
          </div>
          {notice && (
            <p className="flex items-center gap-1.5 text-[13px] text-[var(--color-sev-pass)]">
              <Icon.Check width={15} height={15} />
              {notice}
            </p>
          )}
          {created && <CreatedLink invite={created} onDone={() => setCreated(null)} />}
          {error && <ErrorNote>{error}</ErrorNote>}
        </div>
      )}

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
            <MemberRow
              key={m.user_id}
              member={m}
              canManage={canManage}
              isSelf={m.user_id === user?.id}
              onChanged={members.reload}
              onError={setError}
            />
          ))}
          {pending.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-5 py-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-ink-700 text-fog-500">
                <Icon.Clock width={14} height={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] text-fog-300">{i.email}</p>
                <p className="text-[12px] text-fog-500">
                  Invited as {i.role} · link expires {shortDate(i.expires_at)}
                </p>
              </div>
              <Chip>Pending</Chip>
              <Button variant="secondary" size="sm" onClick={() => void revoke(i.id)}>
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}

      {!canManage && (
        <p className="border-t border-ink-850 px-5 py-3 text-[12.5px] text-fog-500">
          Only owners and admins can invite people.
        </p>
      )}
    </Card>
  );
}
