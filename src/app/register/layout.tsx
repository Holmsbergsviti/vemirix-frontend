import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a Vemirix account and run your first security scan.",
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <main id="main">{children}</main>;
}
