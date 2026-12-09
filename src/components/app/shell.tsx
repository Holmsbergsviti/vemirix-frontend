"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/logo";
import { Icon } from "@/components/ui/icons";
import { Button, Chip, Spinner } from "@/components/ui/primitives";
import { useSession } from "@/lib/session";
import { useDemo, useTabDemo } from "@/lib/demo";
import { cx } from "@/lib/format";
import { CommandPalette, useCommandPalette } from "@/components/app/command-palette";

const NAV = [
  { href: "/app", label: "Overview", icon: Icon.Chart, exact: true },
  { href: "/app/repos", label: "Repositories", icon: Icon.Repo },
  { href: "/app/agent", label: "Agents", icon: Icon.Sparkles, badge: "New" },
  { href: "/app/usage", label: "AI usage", icon: Icon.Sliders },
  { href: "/app/settings", label: "Settings", icon: Icon.Gear },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const demo = useDemo();
  const palette = useCommandPalette();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-dvh bg-ink-950">
      {/* ── Sidebar ─────────────────────────────────────────────────── */}
      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-ink-850 bg-ink-900 transition-transform lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-ink-850 px-5">
          <Logo href="/app" />
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <Icon.Close />
          </Button>
        </div>

        <div className="border-b border-ink-850 p-3">
          <WorkspaceSwitcher />
        </div>

        <nav className="thin-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Dashboard">
          {NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] transition-colors",
                  active
                    ? "bg-ink-800 font-medium text-fog-100"
                    : "text-fog-400 hover:bg-ink-850 hover:text-fog-200",
                )}
              >
                <item.icon
                  width={16}
                  height={16}
                  className={active ? "text-iris-400" : ""}
                />
                <span className="flex-1">{item.label}</span>
                {item.badge && (
                  <span className="rounded bg-ink-750 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-fog-400">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <UserFooter />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Main ────────────────────────────────────────────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-ink-850 bg-ink-950/85 px-4 backdrop-blur-xl sm:px-6 lg:h-12">
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden"
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
          >
            <Icon.Menu />
          </Button>
          <HistoryButtons />
          <span className="ml-1 truncate text-[13px] font-medium text-fog-300">
            {sectionLabel(pathname)}
          </span>
          <button
            onClick={() => palette.setOpen(true)}
            className="ml-auto inline-flex h-8 items-center gap-2 rounded-lg border border-ink-750 bg-ink-850 px-2.5 text-[12.5px] text-fog-500 transition-colors hover:border-ink-700 hover:text-fog-300 lg:w-[280px]"
            aria-label="Jump to a page, repository or finding"
          >
            <Icon.Search width={14} height={14} />
            <span className="hidden flex-1 text-left lg:inline">Jump to…</span>
            <kbd className="hidden rounded border border-ink-700 px-1 font-mono text-[10.5px] lg:inline">Ctrl K</kbd>
          </button>
          <div className="lg:hidden">
            <Logo href="/app" />
          </div>
        </div>

        {demo && <DemoBanner />}

        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
        <CommandPalette open={palette.open} onClose={() => palette.setOpen(false)} />
      </div>
    </div>
  );
}

/** The section a path belongs to, as named in the sidebar. */
function sectionLabel(pathname: string): string {
  if (pathname.startsWith("/app/scans")) return "Repositories";
  const match = [...NAV]
    .reverse()
    .find((n) => (n.exact ? pathname === n.href : pathname.startsWith(n.href)));
  return match?.label ?? "";
}

/** Where Back goes when there is no earlier page in this tab. */
function parentPath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1) return null;
  if (parts[1] === "scans") return "/app/repos";
  return "/" + parts.slice(0, -1).join("/");
}

// The Navigation API (Chromium) knows whether Back/Forward lead anywhere;
// elsewhere fall back to the history length and keep Forward enabled.
type NavApi = EventTarget & { canGoBack: boolean; canGoForward: boolean };

function HistoryButtons() {
  const router = useRouter();
  const pathname = usePathname();
  const [can, setCan] = useState({ back: false, forward: false });

  useEffect(() => {
    const nav = (window as unknown as { navigation?: NavApi }).navigation;
    const update = () =>
      setCan(
        nav && "canGoBack" in nav
          ? { back: nav.canGoBack, forward: nav.canGoForward }
          : { back: window.history.length > 1, forward: true },
      );
    update();
    nav?.addEventListener("currententrychange", update);
    return () => nav?.removeEventListener("currententrychange", update);
  }, [pathname]);

  const parent = parentPath(pathname);
  const btn =
    "flex size-8 items-center justify-center rounded-lg border border-ink-750 bg-ink-850 text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-ink-750 disabled:hover:text-fog-300";

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        className={btn}
        aria-label="Go back"
        title="Back"
        disabled={!can.back && !parent}
        onClick={() => (can.back ? router.back() : parent && router.push(parent))}
      >
        <Icon.ChevronLeft width={16} height={16} />
      </button>
      <button
        type="button"
        className={btn}
        aria-label="Go forward"
        title="Forward"
        disabled={!can.forward}
        onClick={() => router.forward()}
      >
        <Icon.ChevronRight width={16} height={16} />
      </button>
    </div>
  );
}

function DemoBanner() {
  const tabDemo = useTabDemo();
  const { signOut } = useSession();

  if (tabDemo) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-iris-700/30 bg-[color-mix(in_srgb,var(--color-iris-500)_9%,transparent)] px-5 py-2 text-[12.5px] text-iris-200">
        <Icon.Sparkles width={14} height={14} />
        <span className="font-medium">Interactive demo.</span>
        <span className="min-w-0 flex-1 break-words text-fog-400">
          Sample data. Nothing here touches a real repository.
        </span>
        <button
          onClick={() => void signOut()}
          className="rounded-md px-2 py-0.5 font-medium text-iris-200 underline-offset-2 hover:underline"
        >
          Exit demo
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-iris-700/30 bg-[color-mix(in_srgb,var(--color-iris-500)_9%,transparent)] px-5 py-2 text-[12.5px] text-iris-200">
      <Icon.Sparkles width={14} height={14} />
      <span className="font-medium">Demo data.</span>
      <span className="min-w-0 break-words text-fog-400">
        Nothing here is a real repository. Point{" "}
        <code className="font-mono">NEXT_PUBLIC_API_BASE_URL</code> at a running
        Vemirix API and set{" "}
        <code className="font-mono">NEXT_PUBLIC_DEMO_MODE=false</code> to use it
        for real.
      </span>
    </div>
  );
}

function WorkspaceSwitcher() {
  const { workspaces, workspace, selectWorkspace } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  if (!workspace) {
    return <div className="h-[46px] animate-pulse rounded-lg bg-ink-850" />;
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full items-center gap-2.5 rounded-lg border border-ink-750 bg-ink-850 px-3 py-2 text-left transition-colors hover:border-ink-700"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-iris-500/20 text-[12px] font-semibold text-iris-300">
          {workspace.name.slice(0, 2).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-fog-100">
            {workspace.name}
          </span>
          <span className="block text-[11px] capitalize text-fog-500">
            {workspace.role ?? workspace.type}
          </span>
        </span>
        <Icon.ChevronDown width={15} height={15} className="shrink-0 text-fog-500" />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-ink-700 bg-ink-800 py-1 shadow-2xl"
        >
          {workspaces.map((w) => (
            <li key={w.id}>
              <button
                role="option"
                aria-selected={w.id === workspace.id}
                onClick={() => {
                  const changed = w.id !== workspace.id;
                  selectWorkspace(w.id);
                  setOpen(false);
                  // A repository or scan page belongs to the workspace just
                  // left; staying on it would only show "not found".
                  if (changed && /^\/app\/(repos|scans)\/[^/]+/.test(pathname)) {
                    router.push("/app");
                  }
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-fog-200 transition-colors hover:bg-ink-750"
              >
                <span className="flex-1 truncate">{w.name}</span>
                {w.id === workspace.id && (
                  <Icon.Check width={14} height={14} className="text-iris-400" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UserFooter() {
  const { user, signOut } = useSession();
  const [busy, setBusy] = useState(false);

  return (
    <div className="border-t border-ink-850 p-3">
      <div className="flex items-center gap-2.5 px-1 py-1.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink-750 text-[11px] font-semibold text-fog-300">
          {(user?.display_name ?? user?.email ?? "?").slice(0, 2).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium text-fog-200">
            {user?.display_name ?? "Signed in"}
          </p>
          <p className="truncate text-[11px] text-fog-500">{user?.email}</p>
        </div>
        <button
          onClick={() => {
            setBusy(true);
            void signOut();
          }}
          aria-label="Sign out"
          className="rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
        >
          {busy ? <Spinner /> : <Icon.Logout width={16} height={16} />}
        </button>
      </div>
    </div>
  );
}

/**
 * Page header used at the top of every dashboard screen.
 *
 * With a breadcrumb, the last crumb becomes a "Back to ..." button, so a
 * detail page always has an obvious way up.
 */
export function PageHeader({
  title,
  description,
  breadcrumb,
  action,
  meta,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  breadcrumb?: { href: string; label: string }[];
  action?: React.ReactNode;
  meta?: React.ReactNode;
}) {
  const up = breadcrumb?.[breadcrumb.length - 1];
  return (
    <div className="border-b border-ink-850 px-5 py-6 sm:px-8">
      {up && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            href={up.href}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-750 bg-ink-850 px-2.5 py-1 text-[12.5px] font-medium text-fog-300 transition-colors hover:border-ink-700 hover:text-fog-100"
          >
            <Icon.ArrowLeft width={14} height={14} />
            <span className="max-w-[240px] truncate">{up.label}</span>
          </Link>
          {breadcrumb!.length > 1 && (
            <nav
              className="hidden items-center gap-1.5 text-[12.5px] text-fog-500 sm:flex"
              aria-label="Breadcrumb"
            >
              {breadcrumb!.slice(0, -1).map((b, i) => (
                <span key={b.href} className="flex items-center gap-1.5">
                  {i > 0 && <Icon.ChevronRight width={13} height={13} className="text-ink-600" />}
                  <Link href={b.href} className="transition-colors hover:text-fog-300">
                    {b.label}
                  </Link>
                </span>
              ))}
            </nav>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-fog-100">
            {title}
          </h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-fog-400">
              {description}
            </p>
          )}
          {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
        {action && <div className="min-w-0 max-w-full">{action}</div>}
      </div>
    </div>
  );
}

export { Chip };
