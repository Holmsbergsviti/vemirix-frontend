import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <div className="aurora" />
      <div className="relative">
        <LogoMark size={34} className="mx-auto" />
        <p className="mt-8 font-mono text-[13px] text-iris-400">404</p>
        <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.02em] text-fog-100">
          Nothing here
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[14.5px] leading-relaxed text-fog-400">
          That page does not exist. It may have been a scan or repository that
          has since been removed.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink href="/app" variant="secondary">
            Go to the dashboard
          </ButtonLink>
          <Link
            href="/"
            className="text-[13.5px] text-fog-400 underline underline-offset-4 transition-colors hover:text-fog-200"
          >
            Back to the site
          </Link>
        </div>
      </div>
    </div>
  );
}
