"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";

/** Two-key "go to" shortcuts: g then a letter, like GitHub and Gmail. */
export const GO_TO: { key: string; label: string; href: string }[] = [
  { key: "o", label: "Overview", href: "/app" },
  { key: "r", label: "Repositories", href: "/app/repos" },
  { key: "f", label: "Findings", href: "/app/findings" },
  { key: "a", label: "Agents and API keys", href: "/app/agent" },
  { key: "u", label: "AI usage", href: "/app/usage" },
  { key: "s", label: "Settings", href: "/app/settings" },
];

const OTHER: { keys: string[]; label: string }[] = [
  { keys: ["Ctrl", "K"], label: "Jump to a page, repository or finding" },
  { keys: ["j", "k"], label: "Next / previous finding" },
  { keys: ["Alt", "↑ / ↓"], label: "Move a repository (on its drag handle)" },
  { keys: ["?"], label: "Show these shortcuts" },
  { keys: ["Esc"], label: "Close a dialog, drawer or menu" },
];

/** Typing in a field must never trigger a shortcut. */
function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)
  );
}

/** `?` opens the cheat sheet; `g` then a letter goes to a page. */
export function KeyboardShortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let pendingG = 0;
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.key === "g") {
        pendingG = Date.now();
        return;
      }
      if (pendingG && Date.now() - pendingG < 1200) {
        const hit = GO_TO.find((g) => g.key === e.key.toLowerCase());
        pendingG = 0;
        if (hit) {
          e.preventDefault();
          setOpen(false);
          router.push(hit.href);
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [router]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[var(--radius-card)] border border-ink-700 bg-ink-900 p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center gap-2">
          <Icon.Keyboard width={17} height={17} className="text-iris-300" />
          <h2 className="flex-1 text-[15px] font-semibold text-fog-100">Keyboard shortcuts</h2>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="rounded-md p-1 text-fog-500 hover:bg-ink-800 hover:text-fog-200"
          >
            <Icon.Close width={16} height={16} />
          </button>
        </div>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fog-500">Go to</p>
        <ul className="mb-4 space-y-1.5">
          {GO_TO.map((g) => (
            <Row key={g.key} keys={["g", g.key]} label={g.label} />
          ))}
        </ul>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fog-500">Everywhere</p>
        <ul className="space-y-1.5">
          {OTHER.map((o) => (
            <Row key={o.label} keys={o.keys} label={o.label} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Row({ keys, label }: { keys: string[]; label: string }) {
  return (
    <li className="flex items-center justify-between gap-4 text-[13px] text-fog-300">
      <span>{label}</span>
      <span className="flex shrink-0 gap-1">
        {keys.map((k) => (
          <kbd
            key={k}
            className="min-w-[1.6rem] rounded-md border border-ink-700 bg-ink-850 px-1.5 py-0.5 text-center font-mono text-[11.5px] text-fog-200"
          >
            {k}
          </kbd>
        ))}
      </span>
    </li>
  );
}
