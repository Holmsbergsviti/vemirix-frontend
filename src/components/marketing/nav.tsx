"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/ui/logo";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";
import { cx } from "@/lib/format";

const LINKS = [
  { href: "/demo", label: "Demo" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/security", label: "Security" },
  { href: "/docs", label: "Docs" },
  { href: "/changelog", label: "What's new" },
];

export function MarketingNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/65 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cx(
                "rounded-lg px-3 py-1.5 text-[13.5px] transition-colors",
                pathname === l.href
                  ? "text-fog-100"
                  : "text-fog-400 hover:text-fog-100",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ButtonLink href="/login" variant="ghost" size="sm">
            Sign in
          </ButtonLink>
          <ButtonLink href="/register" size="sm">
            Start scanning
          </ButtonLink>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="md:hidden"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <Icon.Close /> : <Icon.Menu />}
        </Button>
      </div>

      {open && (
        <div className="border-t border-ink-800 px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-fog-300 hover:bg-ink-850 hover:text-fog-100"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex gap-2">
            <ButtonLink href="/login" variant="secondary" size="sm" className="flex-1">
              Sign in
            </ButtonLink>
            <ButtonLink href="/register" size="sm" className="flex-1">
              Start scanning
            </ButtonLink>
          </div>
        </div>
      )}
    </header>
  );
}
