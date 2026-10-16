"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/primitives";
import { enterDemo } from "@/lib/demo";

/**
 * Opens a dashboard page with demo data, in this tab, with no sign-in.
 * A button rather than a link: the demo has to be switched on before the
 * dashboard loads, or its guard would send the visitor to sign in.
 */
export function DemoLink({
  href = "/app",
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={() => {
        enterDemo();
        router.push(href);
      }}
    >
      {children}
    </Button>
  );
}
