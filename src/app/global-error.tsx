"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/ui/error-screen";

/** Last resort: the root layout itself failed, so this renders its own shell. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <ErrorScreen error={error} reset={reset} />
      </body>
    </html>
  );
}
