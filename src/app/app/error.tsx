"use client";

import { ErrorScreen } from "@/components/ui/error-screen";

/** Rendered inside the dashboard shell, so the sidebar stays usable. */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorScreen
      error={error}
      reset={reset}
      homeHref="/app"
      homeLabel="Go to the overview"
    />
  );
}
