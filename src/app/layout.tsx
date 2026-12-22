import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { SITE_URL } from "@/lib/api/config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Vemirix — AI-powered security clarity for engineering teams",
    template: "%s · Vemirix",
  },
  description:
    "Vemirix scans repositories in Python, JavaScript/TypeScript, Go, Java, Ruby, PHP and C# for secrets, vulnerable dependencies and dangerous code patterns, scores the risk 0–100, and explains what to fix first — without drowning developers in noise.",
  keywords: [
    "security scanning",
    "Python security",
    "SAST",
    "secret detection",
    "dependency vulnerabilities",
    "AI security agent",
  ],
  openGraph: {
    type: "website",
    siteName: "Vemirix",
    title: "Vemirix — AI-powered security clarity for engineering teams",
    description:
      "High-confidence findings, a 0–100 risk score, and a fix plan you can act on. Not a wall of alerts.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#07080b",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-iris-500 focus:px-4 focus:py-2 focus:text-sm focus:text-white"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
