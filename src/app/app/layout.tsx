import type { Metadata } from "next";
import { DashboardGuard } from "@/components/app/dashboard-guard";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Vemirix" },
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <DashboardGuard>{children}</DashboardGuard>;
}
