import Link from "next/link";
import { cx } from "@/lib/format";

/**
 * Vemirix mark: a shield outline whose lower point doubles as the "V", with a
 * scan line crossing it. Drawn rather than imported so it stays crisp at every
 * size and inherits colour from its container.
 */
export function LogoMark({ className, size = 26 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vx-mark" x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--color-iris-300)" />
          <stop offset="1" stopColor="var(--color-iris-600)" />
        </linearGradient>
      </defs>
      <path
        d="M16 2.6 27.2 6.6v9.1c0 6.6-4.6 12.3-11.2 14-6.6-1.7-11.2-7.4-11.2-14V6.6L16 2.6Z"
        stroke="url(#vx-mark)"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="m10.6 12.2 5.4 8.6 5.4-8.6"
        stroke="url(#vx-mark)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.6 15.6h16.8"
        stroke="var(--color-iris-400)"
        strokeOpacity="0.42"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({
  href = "/",
  className,
  showWordmark = true,
}: {
  href?: string;
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cx("inline-flex items-center gap-2.5 text-fog-100", className)}
    >
      <LogoMark />
      {showWordmark && (
        <span className="text-[17px] font-semibold tracking-[-0.02em]">Vemirix</span>
      )}
    </Link>
  );
}
