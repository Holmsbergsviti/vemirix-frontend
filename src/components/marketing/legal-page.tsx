import type { ReactNode } from "react";
import { Chip } from "@/components/ui/primitives";

/** Shared layout for the privacy policy, terms and DPA. */
export function LegalPage({
  label,
  title,
  updated,
  intro,
  children,
}: {
  label: string;
  title: string;
  updated: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
      <header>
        <Chip tone="iris">{label}</Chip>
        <h1 className="mt-5 text-[clamp(2rem,4.5vw,2.6rem)] font-semibold leading-tight tracking-[-0.03em] text-fog-100">
          {title}
        </h1>
        <p className="mt-3 text-[13px] text-fog-500">Last updated {updated}</p>
        <div className="mt-5 text-[15.5px] leading-relaxed text-fog-300">{intro}</div>
      </header>
      <div className="legal mt-6">{children}</div>
    </div>
  );
}

export function LegalSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 pt-10">
      <h2 className="text-[18px] font-semibold tracking-tight text-fog-100">{title}</h2>
      <div className="mt-4 space-y-3 text-[14.5px] leading-relaxed text-fog-300 [&_li]:ml-5 [&_li]:list-disc [&_a]:text-iris-300 [&_a]:underline [&_a]:underline-offset-4">
        {children}
      </div>
    </section>
  );
}

/** Who processes customer data on Vemirix's behalf. Shared by the privacy policy and the DPA. */
export const SUBPROCESSORS: { name: string; purpose: string; data: string }[] = [
  { name: "Railway", purpose: "Hosting of the API, scan worker, database and queue", data: "All service data, including temporary repository clones during a scan" },
  { name: "Netlify", purpose: "Hosting of the website and dashboard", data: "Request logs (IP address, browser)" },
  { name: "GitHub", purpose: "Sign-in and repository access you grant", data: "Your GitHub identity; the repositories you connect" },
  { name: "Anthropic or OpenAI", purpose: "AI triage, explanations and fixes (Deep scans and Fix with AI only)", data: "Findings and masked excerpts of the source code around them" },
  { name: "OSV.dev (Google)", purpose: "Known-vulnerability lookups", data: "Package names and versions only, never code" },
  { name: "Cloudflare R2 or Amazon S3", purpose: "Storage of generated PDF reports, where enabled", data: "PDF reports" },
];

export function SubprocessorTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13.5px]">
        <thead className="text-fog-500">
          <tr>
            <th className="py-2 pr-4 font-medium">Subprocessor</th>
            <th className="py-2 pr-4 font-medium">Purpose</th>
            <th className="py-2 font-medium">Data</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-850 text-fog-300">
          {SUBPROCESSORS.map((s) => (
            <tr key={s.name}>
              <td className="py-2.5 pr-4 align-top text-fog-100">{s.name}</td>
              <td className="py-2.5 pr-4 align-top">{s.purpose}</td>
              <td className="py-2.5 align-top">{s.data}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
