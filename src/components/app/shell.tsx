"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/ui/logo";
import { Icon } from "@/components/ui/icons";
import { Button, Chip, Spinner } from "@/components/ui/primitives";
import { useSession } from "@/lib/session";
import { useDemo, useTabDemo } from "@/lib/demo";
import { cx } from "@/lib/format";
import { api } from "@/lib/api/endpoints";
import { useAsync } from "@/lib/use-async";
import { REPOS_CHANGED } from "@/lib/use-stored-state";
import { CommandPalette, useCommandPalette } from "@/components/app/command-palette";
import { KeyboardShortcuts } from "@/components/app/keyboard-shortcuts";

const NAV = [
  { href: "/app", label: "Overview", icon: Icon.Chart, exact: true },
  { href: "/app/repos", label: "Repositories", icon: Icon.Repo },
  { href: "/app/findings", label: "Findings", icon: Icon.Bug },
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
          "fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col border-r border-white/[0.06] bg-[linear-gradient(180deg,#0e1016_0%,#0a0c10_100%)] shadow-[inset_-1px_0_0_rgba(255,255,255,0.02)] transition-transform lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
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

        <div className="px-2.5 pb-2">
          <WorkspaceSwitcher />
        </div>

        <nav className="px-2.5 py-1" aria-label="Dashboard">
          <NavLink item={NAV[0]} pathname={pathname} />
          <NavLink item={NAV[2]} pathname={pathname} />
        </nav>

        <SidebarRepos pathname={pathname} />

        <nav className="space-y-px border-t border-ink-850 px-2.5 py-2" aria-label="Account and tools">
          {NAV.slice(3).map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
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
        <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-white/[0.06] bg-ink-950/70 px-4 backdrop-blur-xl backdrop-saturate-150 sm:px-6 lg:h-14">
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
            className="ml-auto inline-flex h-8 items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12.5px] text-fog-500 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-white/[0.14] hover:text-fog-300 lg:w-[280px]"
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
        <KeyboardShortcuts />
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

function NavLink({ item, pathname }: { item: (typeof NAV)[number]; pathname: string }) {
  const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
        active
          ? "bg-white/[0.06] font-medium text-fog-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_1px_2px_rgba(0,0,0,0.35)] before:absolute before:-left-2.5 before:top-1.5 before:bottom-1.5 before:w-[2px] before:rounded-full before:bg-iris-400 before:shadow-[0_0_8px_rgba(154,141,255,0.9)]"
          : "text-fog-400 hover:bg-white/[0.04] hover:text-fog-200",
      )}
    >
      <item.icon width={15} height={15} className={active ? "text-iris-400" : ""} />
      <span className="flex-1">{item.label}</span>
      {item.badge && (
        <span className="rounded bg-ink-750 px-1.5 py-px text-[9.5px] font-medium uppercase tracking-wide text-fog-400">
          {item.badge}
        </span>
      )}
    </Link>
  );
}

/**
 * The repositories, in the sidebar, worst first: each with its latest risk
 * score and how many critical findings are open, one click from its page.
 */
function SidebarRepos({ pathname }: { pathname: string }) {
  const { workspace } = useSession();
  const wsId = workspace?.id;
  // Refetch when moving between a list page and a repo / scan page, so the
  // scores follow a scan that just finished, without a request per click.
  const onDetail = /^\/app\/(repos|scans)\/[^/]+/.test(pathname);
  // One request: the list carries each repository's latest scan.
  const rows = useAsync(
    async () =>
      (await api.repos.list(wsId!)).map((r) => ({
        repo: r,
        latest: r.latest_scan,
        running: r.scanning,
      })),
    [wsId, onDetail],
    { enabled: !!wsId },
  );
  const reloadRows = rows.reload;
  useEffect(() => {
    window.addEventListener(REPOS_CHANGED, reloadRows);
    return () => window.removeEventListener(REPOS_CHANGED, reloadRows);
  }, [reloadRows]);
  // Pinned first, in the workspace's order; then the rest, worst first.
  const sorted = useMemo(
    () =>
      [...(rows.data ?? [])].sort(
        (a, b) =>
          Number(b.repo.pinned) - Number(a.repo.pinned) ||
          (a.repo.pinned && b.repo.pinned
            ? (a.repo.position ?? 1e9) - (b.repo.position ?? 1e9)
            : 0) ||
          (b.latest?.risk_score ?? -1) - (a.latest?.risk_score ?? -1) ||
          a.repo.full_name.localeCompare(b.repo.full_name),
      ),
    [rows.data],
  );
  const criticals = sorted.reduce((n, r) => n + (r.latest?.critical_count ?? 0), 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col px-2.5 pb-2">
      <Link
        href="/app/repos"
        className={cx(
          "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider transition-colors",
          pathname === "/app/repos" ? "bg-ink-800 text-fog-100" : "text-fog-500 hover:text-fog-300",
        )}
      >
        <span className="flex-1">Repositories</span>
        {criticals > 0 && (
          <span className="rounded-full bg-[color-mix(in_srgb,var(--color-sev-critical)_18%,transparent)] px-1.5 text-[10.5px] tabular-nums text-[var(--color-sev-critical)]" title={`${criticals} critical findings open`}>
            {criticals}
          </span>
        )}
        <span className="tabular-nums text-fog-500">{sorted.length || ""}</span>
      </Link>
      <ul className="thin-scroll min-h-0 flex-1 space-y-px overflow-y-auto">
        {rows.loading && !rows.data &&
          Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="h-8 animate-pulse rounded-md bg-ink-850/60" />
          ))}
        {sorted.map(({ repo, latest, running }) => {
          const active = pathname === `/app/repos/${repo.id}`;
          const score = latest?.risk_score ?? null;
          const tone =
            !latest ? "var(--color-ink-600)"
            : latest.critical_count ? "var(--color-sev-critical)"
            : latest.high_count ? "var(--color-sev-high)"
            : (score ?? 0) >= 40 ? "var(--color-sev-medium)"
            : "var(--color-sev-pass)";
          return (
            <li key={repo.id}>
              <Link
                href={`/app/repos/${repo.id}`}
                aria-current={active ? "page" : undefined}
                title={`${repo.full_name}${latest ? ` · ${latest.critical_count} critical, ${latest.high_count} high` : " · not scanned yet"}`}
                className={cx(
                  "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors",
                  active ? "bg-ink-800 text-fog-100" : "text-fog-300 hover:bg-ink-850 hover:text-fog-100",
                )}
              >
                <span aria-hidden="true" className={cx("size-1.5 shrink-0 rounded-full", running && "animate-pulse")} style={{ background: tone }} />
                <span className="min-w-0 flex-1 truncate">{repo.name}</span>
                {repo.pinned && (
                  <Icon.Pin width={11} height={11} className="shrink-0 text-fog-500" aria-label="Pinned" />
                )}
                {latest && latest.critical_count > 0 && (
                  <span className="text-[10.5px] tabular-nums text-[var(--color-sev-critical)]">{latest.critical_count}c</span>
                )}
                <span className="w-6 text-right text-[11.5px] tabular-nums text-fog-500">{score ?? "—"}</span>
              </Link>
            </li>
          );
        })}
        {!rows.loading && sorted.length === 0 && (
          <li>
            <Link href="/app/repos" className="block rounded-md px-2.5 py-1.5 text-[12.5px] text-iris-300 hover:text-iris-200">
              Connect a repository
            </Link>
          </li>
        )}
      </ul>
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
    return <div className="h-[34px] animate-pulse rounded-md bg-ink-850" />;
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-white/[0.12]"
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[linear-gradient(140deg,#9a8dff,#4c3bb8)] text-[10.5px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
          {workspace.name.slice(0, 2).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-1.5">
            <span className="truncate text-[12.5px] font-medium text-fog-100">{workspace.name}</span>
            <span className="shrink-0 text-[10.5px] capitalize text-fog-500">{workspace.role ?? workspace.type}</span>
          </span>
        </span>
        <Icon.ChevronDown width={15} height={15} className="shrink-0 text-fog-500" />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-white/10 bg-ink-850/95 py-1 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] backdrop-blur-xl"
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
    <div className="flex items-center gap-2 border-t border-ink-850 px-3.5 py-2.5">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#313847,#1a1f2a)] text-[10px] font-semibold text-fog-200 ring-1 ring-inset ring-white/10">
        {(user?.display_name ?? user?.email ?? "?").slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1" title={user?.email ?? undefined}>
        <p className="truncate text-[12px] font-medium leading-tight text-fog-200">
          {user?.display_name ?? "Signed in"}
        </p>
        <p className="truncate text-[10.5px] leading-tight text-fog-500">{user?.email}</p>
      </div>
      <button
        onClick={() => {
          setBusy(true);
          void signOut();
        }}
        aria-label="Sign out"
        title="Sign out"
        className="rounded-md p-1.5 text-fog-500 transition-colors hover:bg-ink-800 hover:text-fog-200"
      >
        {busy ? <Spinner /> : <Icon.Logout width={15} height={15} />}
      </button>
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
