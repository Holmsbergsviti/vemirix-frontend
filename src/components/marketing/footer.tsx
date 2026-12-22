import Link from "next/link";
import { Logo } from "@/components/ui/logo";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/demo", label: "Demo" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/docs", label: "Documentation" },
      { href: "/changelog", label: "What's new" },
      { href: "/app", label: "Dashboard" },
    ],
  },
  {
    title: "Trust",
    links: [
      { href: "/security", label: "Security posture" },
      { href: "/security#disclosure", label: "Report a vulnerability" },
      { href: "/security#data", label: "Data handling" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/dpa", label: "Data processing (DPA)" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-ink-850 bg-ink-950">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed text-fog-400">
            Security analysis for your repositories. High-confidence findings,
            ranked by what actually matters in your codebase.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-fog-500">
              {col.title}
            </h3>
            <ul className="mt-3 space-y-2">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="text-[13.5px] text-fog-400 transition-colors hover:text-fog-100"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-ink-850">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-[12.5px] text-fog-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Vemirix. All rights reserved.</p>
          <p>
            Vemirix performs defensive analysis on repositories you are
            authorized to access.
          </p>
        </div>
      </div>
    </footer>
  );
}
