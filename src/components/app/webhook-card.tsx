"use client";

/**
 * Alerts: one webhook per workspace for new critical and high findings.
 * Works with Slack and Discord incoming webhooks. The signing secret is shown
 * once, right after the URL is saved.
 */
import { useState } from "react";
import { Button, Card, CardHeader, ErrorNote, Field, Skeleton } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/app/api-keys-card";
import { api } from "@/lib/api/endpoints";
import { useAsync } from "@/lib/use-async";

export function WebhookCard({ workspaceId }: { workspaceId: string }) {
  const confirm = useConfirm();
  const hook = useAsync(() => api.webhooks.get(workspaceId), [workspaceId]);
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  const current = hook.data?.url ?? null;

  async function save() {
    const value = url.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.webhooks.set(workspaceId, value);
      setSecret(res.secret);
      setUrl("");
      setTestResult(null);
      hook.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the webhook.");
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    setError(null);
    setTestResult(null);
    try {
      const res = await api.webhooks.test(workspaceId);
      setTestResult(res.ok ? `Sent. They answered ${res.status}.` : `They answered ${res.status}. Check the URL.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The test could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const ok = await confirm({
      title: "Remove webhook?",
      message: "Vemirix stops sending alerts to it.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api.webhooks.clear(workspaceId);
      setSecret(null);
      setTestResult(null);
      hook.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove the webhook.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Webhook"
        subtitle="Posts when a scan finds new critical or high findings. Slack and Discord work as is."
      />
      <div className="space-y-4 px-5 py-5">
        {error && <ErrorNote>{error}</ErrorNote>}
        {hook.loading && !hook.data ? (
          <Skeleton className="h-10 w-full" />
        ) : (
          <>
            {current && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-750 bg-ink-850 px-3 py-2">
                <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-fog-200">{current}</code>
                <Button variant="secondary" size="sm" disabled={busy} onClick={() => void test()}>
                  Send test
                </Button>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => void remove()}>
                  Remove
                </Button>
              </div>
            )}
            {testResult && <p className="text-[13px] text-fog-300">{testResult}</p>}
            {secret && (
              <div className="space-y-2 rounded-xl border border-iris-500/30 bg-iris-500/5 p-4">
                <p className="text-[13px] text-fog-200">
                  Signing secret. Shown once. Each request has an X-Vemirix-Signature header: sha256 HMAC of the body.
                </p>
                <div className="flex items-stretch gap-2">
                  <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg border border-ink-750 bg-ink-900 px-3 py-2 font-mono text-[12.5px] text-fog-200">
                    {secret}
                  </code>
                  <CopyButton text={secret} />
                </div>
              </div>
            )}
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <div className="min-w-0 flex-1">
                <Field
                  label={current ? "Replace URL" : "Webhook URL"}
                  placeholder="https://hooks.slack.com/services/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={busy || !url.trim()}>
                Save
              </Button>
            </form>
          </>
        )}
      </div>
    </Card>
  );
}
