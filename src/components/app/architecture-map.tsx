"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, CardHeader, Chip, ErrorNote, Skeleton } from "@/components/ui/primitives";
import { FindingRow } from "@/components/app/finding-row";
import { api } from "@/lib/api/endpoints";
import type { Finding } from "@/lib/api/types";
import { isComponent, mapModel } from "@/lib/architecture";
import { useAsync } from "@/lib/use-async";
import { SEVERITY_ORDER } from "@/lib/severity";

/**
 * The scan's architecture map: the ArchLens viewer (public/archlens, pinned
 * copy) in a sandboxed iframe, fed the map the backend stored for the scan,
 * with every open Vemirix finding pinned onto it.
 *
 * The iframe has no `allow-same-origin`, so the viewer runs in an opaque
 * origin and cannot read this page's storage (API tokens). Messages are
 * matched on `event.source`, the only check an opaque origin allows. The
 * protocol is ArchLens's embed mode: ready, model, select, open, selected.
 */

const VIEWER_SRC = "/archlens/index.html?embed=1";

const bySeverity = (a: Finding, b: Finding) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];

export function ArchitectureMap({
  scanId,
  findings,
  repoFullName,
  commit,
  focus,
  onOpenFinding,
}: {
  scanId: string;
  /** All the scan's findings; suppressed ones are left off the map. */
  findings: Finding[];
  repoFullName: string | null;
  commit: string | null;
  /** Select and centre this node; `n` changes to ask again for the same node. */
  focus: { node: string; n: number } | null;
  onOpenFinding: (id: string) => void;
}) {
  const arch = useAsync(() => api.scans.architecture(scanId), [scanId]);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [tall, setTall] = useState(false);

  const model = useMemo(
    () => (arch.data ? mapModel(arch.data.model, findings) : null),
    [arch.data, findings],
  );

  const post = useCallback((msg: unknown) => {
    // The viewer's origin is opaque (sandboxed), so "*" is the only target that
    // reaches it; the recipient is our own iframe's window.
    frame.current?.contentWindow?.postMessage(msg, "*");
  }, []);

  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      if (!frame.current || ev.source !== frame.current.contentWindow) return;
      const d = ev.data as { type?: string; node?: string | null; file?: string; line?: number | null };
      if (d?.type === "archlens:ready") setReady(true);
      else if (d?.type === "archlens:selected") setSelected(d.node ?? null);
      else if (d?.type === "archlens:open" && repoFullName && commit && typeof d.file === "string") {
        const path = d.file.split("/").map(encodeURIComponent).join("/");
        window.open(
          `https://github.com/${repoFullName}/blob/${commit}/${path}${d.line ? `#L${d.line}` : ""}`,
          "_blank",
          "noopener,noreferrer",
        );
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [repoFullName, commit]);

  useEffect(() => {
    if (ready && model) post({ type: "archlens:model", model });
  }, [ready, model, post]);

  useEffect(() => {
    if (!ready || !focus) return;
    post({ type: "archlens:select", node: isComponent(focus.node) ? focus.node : `svc:${focus.node}` });
    frame.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [ready, focus, post]);

  const open = useMemo(() => findings.filter((f) => !f.suppressed), [findings]);
  const stats = useMemo(() => {
    const onComponent = open.filter((f) => f.arch_node_id && isComponent(f.arch_node_id));
    return {
      security: onComponent.filter((f) => f.category !== "logic").length,
      logic: onComponent.filter((f) => f.category === "logic").length,
      offMap: open.filter((f) => !f.arch_node_id || !isComponent(f.arch_node_id)),
    };
  }, [open]);

  const selectedFindings = useMemo(() => {
    if (!selected) return [];
    const id = selected.startsWith("svc:") ? selected.slice(4) : selected;
    return open.filter((f) => f.arch_node_id === id).sort(bySeverity);
  }, [selected, open]);
  const selectedName = selected
    ? (arch.data?.model.nodes.find((n) => n.id === selected)?.label as string | undefined) ??
      selected.replace(/^svc:/, "")
    : null;

  if (arch.loading && !arch.data) {
    return (
      <Card>
        <CardHeader title="Architecture" subtitle="Loading the map…" />
        <div className="p-5">
          <Skeleton className="h-[420px] w-full" />
        </div>
      </Card>
    );
  }
  if (arch.error) {
    return (
      <Card>
        <CardHeader title="Architecture" />
        <div className="p-5">
          <ErrorNote>{arch.error}</ErrorNote>
        </div>
      </Card>
    );
  }
  if (!arch.data) {
    return (
      <Card>
        <CardHeader
          title="Architecture"
          subtitle="This scan has no architecture map. Scans from now on draw one; run a new scan to see it."
        />
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Architecture"
        subtitle="How the code fits together, with every finding pinned where it lives. Purple 🛡 badges are security findings; red and amber are logic bugs."
        action={
          <Button variant="secondary" size="sm" onClick={() => setTall((t) => !t)}>
            {tall ? "Smaller" : "Taller"}
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-850 px-5 py-3 text-[12.5px] text-fog-400">
        <Chip tone="iris">🛡 {stats.security} security on the map</Chip>
        <Chip>{stats.logic} logic</Chip>
        {stats.offMap.length > 0 && <Chip>{stats.offMap.length} not on a component</Chip>}
      </div>
      <iframe
        ref={frame}
        src={VIEWER_SRC}
        title="Architecture map"
        sandbox="allow-scripts allow-downloads"
        className="block w-full border-0 bg-[#0d1117]"
        style={{ height: tall ? "85vh" : 680 }}
      />
      {selected && (
        <div className="border-t border-ink-850">
          <p className="px-5 pt-4 text-[13px] font-medium text-fog-200">
            {selectedFindings.length
              ? `Findings in ${selectedName} (${selectedFindings.length})`
              : `No open findings in ${selectedName}`}
          </p>
          {selectedFindings.length > 0 && (
            <ul className="divide-y divide-ink-850 pt-2">
              {selectedFindings.map((f) => (
                <FindingRow key={f.id} finding={f} active={false} onOpen={() => onOpenFinding(f.id)} />
              ))}
            </ul>
          )}
        </div>
      )}
      {stats.offMap.length > 0 && (
        <details className="border-t border-ink-850">
          <summary className="cursor-pointer px-5 py-3 text-[13px] text-fog-400 hover:text-fog-200">
            Not on a component ({stats.offMap.length}): dependencies, config and files outside the mapped code
          </summary>
          <ul className="divide-y divide-ink-850">
            {[...stats.offMap].sort(bySeverity).map((f) => (
              <FindingRow key={f.id} finding={f} active={false} onOpen={() => onOpenFinding(f.id)} />
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
