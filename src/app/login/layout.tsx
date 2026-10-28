import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Vemirix with GitHub or your email.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <main id="main">{children}</main>;
}
