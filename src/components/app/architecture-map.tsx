"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, CardHeader, Chip, ErrorNote, Skeleton } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { SevDot } from "@/components/app/findings-workbench";
import type { ArchitectureMap as ArchitectureMapData, Finding } from "@/lib/api/types";
import { isComponent, mapModel } from "@/lib/architecture";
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
  arch,
  findings,
  repoFullName,
  commit,
  focus,
  onOpenFinding,
}: {
  /** The stored map (api.scans.architecture), loaded by the page. */
  arch: { data: ArchitectureMapData | null | undefined; loading: boolean; error: string | null };
  /** All the scan's findings; suppressed ones are left off the map. */
  findings: Finding[];
  repoFullName: string | null;
  commit: string | null;
  /** Select and centre this node; `n` changes to ask again for the same node. */
  focus: { node: string; n: number } | null;
  onOpenFinding: (id: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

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
      const d = ev.data as { type?: string; on?: boolean; node?: string | null; file?: string; line?: number | null };
      if (d?.type === "archlens:ready") setReady(true);
      else if (d?.type === "archlens:fullscreen") {
        // The viewer's full-screen button: take its frame to real full screen.
        const el = frame.current;
        if (d.on) void el?.requestFullscreen?.().catch(() => post({ type: "archlens:fullscreen", on: false }));
        else if (document.fullscreenElement === el) void document.exitFullscreen().catch(() => {});
      }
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
    // Esc (or any other way out of full screen) must put the viewer's button back.
    function onFullscreenChange() {
      post({ type: "archlens:fullscreen", on: document.fullscreenElement === frame.current });
    }
    window.addEventListener("message", onMessage);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [repoFullName, commit, post]);

  useEffect(() => {
    if (ready && model) post({ type: "archlens:model", model });
  }, [ready, model, post]);

  useEffect(() => {
    if (!ready || !focus) return;
    post({ type: "archlens:select", node: isComponent(focus.node) ? focus.node : `svc:${focus.node}` });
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
      <div className="px-5 py-6 sm:px-8"><Card>
        <CardHeader title="Architecture" subtitle="Loading the map…" />
        <div className="p-5">
          <Skeleton className="h-[420px] w-full" />
        </div>
      </Card></div>
    );
  }
  if (arch.error) {
    return (
      <div className="px-5 py-6 sm:px-8"><Card>
        <CardHeader title="Architecture" />
        <div className="p-5">
          <ErrorNote>{arch.error}</ErrorNote>
        </div>
      </Card></div>
    );
  }
  if (!arch.data) {
    return (
      <div className="px-5 py-6 sm:px-8"><Card>
        <CardHeader
          title="Architecture"
          subtitle="This scan has no architecture map. Scans from now on draw one; run a new scan to see it."
        />
      </Card></div>
    );
  }

  return (
    <div className="grid min-h-0 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-ink-850 px-5 py-2.5 text-[12.5px] text-fog-400 sm:px-8">
          <Chip tone="iris">🛡 {stats.security} security on the map</Chip>
          <Chip>{stats.logic} logic</Chip>
          {stats.offMap.length > 0 && <Chip>{stats.offMap.length} not on a component</Chip>}
          <span className="ml-auto hidden text-fog-500 lg:inline">
            Click a box to see its findings. Purple 🛡 = security, red / amber = logic bugs.
          </span>
        </div>
        <iframe
          ref={frame}
          src={VIEWER_SRC}
          title="Architecture map"
          sandbox="allow-scripts allow-downloads"
          allow="fullscreen"
          allowFullScreen
          className="block w-full border-0 bg-[#0d1117]"
          style={{ height: "max(560px, calc(100vh - 13rem))" }}
        />
      </div>

      <aside className="thin-scroll min-w-0 border-ink-850 xl:max-h-[calc(100vh-6.25rem)] xl:overflow-y-auto xl:border-l">
        <div className="border-b border-ink-850 px-5 py-3.5">
          <p className="text-[13px] font-medium text-fog-200">
            {selected
              ? selectedFindings.length
                ? `${selectedName}: ${selectedFindings.length} finding${selectedFindings.length === 1 ? "" : "s"}`
                : `${selectedName}: no open findings`
              : "Nothing selected"}
          </p>
          {!selected && (
            <p className="mt-1 text-[12.5px] leading-relaxed text-fog-500">
              Pick a service or component on the map. Its findings show here; open one to read it.
            </p>
          )}
        </div>
        {selectedFindings.length > 0 && (
          <ul>
            {selectedFindings.map((f) => (
              <MapFindingRow key={f.id} finding={f} onOpen={() => onOpenFinding(f.id)} />
            ))}
          </ul>
        )}
        {stats.offMap.length > 0 && (
          <details className="border-t border-ink-850">
            <summary className="cursor-pointer px-5 py-3 text-[12.5px] text-fog-400 hover:text-fog-200">
              Not on a component ({stats.offMap.length}): dependencies, config, files outside the mapped code
            </summary>
            <ul>
              {[...stats.offMap].sort(bySeverity).map((f) => (
                <MapFindingRow key={f.id} finding={f} onOpen={() => onOpenFinding(f.id)} />
              ))}
            </ul>
          </details>
        )}
      </aside>
    </div>
  );
}

function MapFindingRow({ finding, onOpen }: { finding: Finding; onOpen: () => void }) {
  return (
    <li>
      <button
        onClick={onOpen}
        className="flex w-full items-start gap-2.5 border-b border-ink-850/70 px-5 py-2.5 text-left transition-colors hover:bg-ink-850/70"
      >
        <SevDot severity={finding.severity} className="mt-1.5" />
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] leading-snug text-fog-100">{finding.title}</span>
          {finding.file_path && (
            <span className="mt-0.5 block truncate font-mono text-[11.5px] text-fog-500">
              {finding.file_path}
              {finding.line_start ? `:${finding.line_start}` : ""}
            </span>
          )}
        </span>
        <Icon.ChevronRight width={14} height={14} className="mt-1 shrink-0 text-ink-600" />
      </button>
    </li>
  );
}
