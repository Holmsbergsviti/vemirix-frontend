"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { SevDot } from "@/components/app/findings-workbench";
import { api } from "@/lib/api/endpoints";
import type { Finding } from "@/lib/api/types";
import { cx } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useAsync } from "@/lib/use-async";
import { notifyUrlChange } from "@/lib/use-query-state";
import { SEVERITY_ORDER } from "@/lib/severity";

type Item = {
  id: string;
  group: "Go to" | "Repositories" | "Findings";
  label: string;
  hint?: string;
  href: string;
  finding?: Finding;
};

const PAGES: Item[] = [
  { id: "p-overview", group: "Go to", label: "Overview", href: "/app" },
  { id: "p-repos", group: "Go to", label: "Repositories", href: "/app/repos" },
  { id: "p-findings", group: "Go to", label: "Findings: everything open", href: "/app/findings" },
  { id: "p-agents", group: "Go to", label: "Agents and API keys", href: "/app/agent" },
  { id: "p-usage", group: "Go to", label: "AI usage", href: "/app/usage" },
  { id: "p-settings", group: "Go to", label: "Settings", href: "/app/settings" },
  { id: "p-team", group: "Go to", label: "Settings: team members", href: "/app/settings?tab=team" },
  { id: "p-domains", group: "Go to", label: "Settings: domains", href: "/app/settings?tab=domains" },
];

/** Open with Ctrl+K / Cmd+K (or the search button in the top bar). */
export function useCommandPalette() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return { open, setOpen };
}

/**
 * Jump anywhere: pages, repositories, and the open findings of every
 * repository's latest scan, found by typing part of a name, path or CVE.
 * Loaded when first opened, not on every page.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { workspace } = useSession();
  const wsId = workspace?.id;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoaded(true);
    setQuery("");
    setActive(0);
    const t = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  const data = useAsync(
    async () => {
      const repos = await api.repos.list(wsId!);
      const findings = await Promise.all(
        repos.map(async (r) => {
          try {
            const latest = r.latest_scan;
            if (!latest) return [];
            const list = await api.scans.findings(latest.id);
            return list
              .filter((f) => !f.suppressed)
              .map((f) => ({ f, repo: r.full_name, scanId: latest.id }));
          } catch {
            return [];
          }
        }),
      );
      return { repos, findings: findings.flat() };
    },
    [wsId],
    { enabled: loaded && !!wsId },
  );

  const items = useMemo(() => {
    const all: Item[] = [...PAGES];
    for (const r of data.data?.repos ?? [])
      all.push({
        id: `r-${r.id}`,
        group: "Repositories",
        label: r.full_name,
        hint: [r.pinned && "pinned", r.group, r.default_branch].filter(Boolean).join(" · "),
        href: `/app/repos/${r.id}`,
      });
    const fs = [...(data.data?.findings ?? [])].sort(
      (a, b) => SEVERITY_ORDER[a.f.severity] - SEVERITY_ORDER[b.f.severity],
    );
    for (const { f, repo, scanId } of fs)
      all.push({
        id: `f-${scanId}-${f.id}`,
        group: "Findings",
        label: f.title,
        hint: `${repo}${f.file_path ? ` · ${f.file_path}${f.line_start ? `:${f.line_start}` : ""}` : ""}`,
        href: `/app/scans/${scanId}?tab=findings&f=${encodeURIComponent(f.id)}`,
        finding: f,
      });
    const q = query.trim().toLowerCase();
    if (!q) return all.filter((i) => i.group !== "Findings").concat(all.filter((i) => i.group === "Findings").slice(0, 6));
    const words = q.split(/\s+/);
    return all
      .filter((i) => {
        const text = `${i.label} ${i.hint ?? ""} ${i.finding?.cve_id ?? ""} ${i.finding?.severity ?? ""}`.toLowerCase();
        return words.every((w) => text.includes(w));
      })
      .slice(0, 40);
  }, [data.data, query]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(item: Item | undefined) {
    if (!item) return;
    onClose();
    router.push(item.href);
    notifyUrlChange();
  }

  if (!open) return null;

  let lastGroup = "";
  return (
    <>
      <div className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Jump to"
        className="fixed left-1/2 top-[12vh] z-[61] w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl"
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(items.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            go(items[active]);
          }
        }}
      >
        <div className="flex items-center gap-3 border-b border-ink-750 px-4">
          <Icon.Search width={16} height={16} className="text-fog-500" />
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, repository or finding…"
            aria-label="Search"
            // The box around the dialog already shows where typing goes.
            style={{ outline: "none" }}
            className="h-12 flex-1 bg-transparent text-[14px] text-fog-100 placeholder:text-fog-500 focus:outline-none focus-visible:outline-none"
          />
          <kbd className="rounded border border-ink-700 px-1.5 font-mono text-[10.5px] text-fog-500">Esc</kbd>
        </div>
        <ul ref={listRef} role="listbox" className="thin-scroll max-h-[min(60vh,480px)] overflow-y-auto py-1.5">
          {items.length === 0 && (
            <li className="px-4 py-6 text-center text-[13px] text-fog-500">
              {data.loading ? "Loading…" : "Nothing matches."}
            </li>
          )}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            return (
              <li key={item.id} role="presentation">
                {header && (
                  <p className="px-4 pb-1 pt-2.5 text-[11px] font-medium uppercase tracking-wider text-fog-500">
                    {header}
                    {header === "Findings" && data.loading && " (loading…)"}
                  </p>
                )}
                <button
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(item)}
                  className={cx(
                    "flex w-full items-center gap-3 px-4 py-2 text-left",
                    i === active ? "bg-ink-800" : "",
                  )}
                >
                  {item.finding ? (
                    <SevDot severity={item.finding.severity} />
                  ) : item.group === "Repositories" ? (
                    <Icon.Repo width={14} height={14} className="shrink-0 text-fog-500" />
                  ) : (
                    <Icon.ArrowRight width={14} height={14} className="shrink-0 text-fog-500" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] text-fog-100">{item.label}</span>
                    {item.hint && <span className="block truncate font-mono text-[11.5px] text-fog-500">{item.hint}</span>}
                  </span>
                  {i === active && <Icon.ArrowRight width={13} height={13} className="shrink-0 text-iris-300" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
