import type { Metadata } from "next";
import { Card, Chip } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Security posture",
  description:
    "How Vemirix handles your code and credentials, what it deliberately does not do, and how to report a vulnerability.",
};

export default function SecurityPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
      <header>
        <Chip tone="iris">
          <Icon.ShieldCheck width={13} height={13} />
          Trust
        </Chip>
        <h1 className="mt-5 text-[clamp(2rem,4.5vw,2.9rem)] font-semibold leading-tight tracking-[-0.03em] text-fog-100">
          A security tool should be able to answer this page
        </h1>
        <p className="mt-5 text-[16px] leading-relaxed text-fog-300">
          You are about to give a third party read access to your source code.
          Here is precisely what it does with it, and what it refuses to do.
        </p>
      </header>

      <section id="data" className="scroll-mt-24 pt-14">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          Handling your code
        </h2>
        <div className="mt-5 space-y-4 text-[14.5px] leading-relaxed text-fog-300">
          <p>
            Repositories are cloned into a temporary directory on the scan
            worker. Nothing from the checkout is executed — no dependency
            install, no test run, no build step. The analysis is entirely static.
            The tools that read your files (git, Bandit, the architecture
            parser) run with a stripped environment that holds none of the
            service&rsquo;s own keys. The directory is destroyed when the job
            ends, on success or failure.
          </p>
          <p>
            Source files are not retained after the scan. What persists is the
            findings: rule, severity, confidence, file path, line range, and a
            masked evidence snippet — enough to locate and act on the issue, and
            no more.
          </p>
        </div>
      </section>

      <section className="pt-12">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          Handling credentials we find
        </h2>
        <div className="mt-5 space-y-4 text-[14.5px] leading-relaxed text-fog-300">
          <p>
            A secrets scanner necessarily reads secrets. Vemirix masks a detected
            credential at the point of detection, before it is written to the
            database and before it is included in any prompt. What is stored is a
            fingerprint and a redacted snippet showing enough context to find the
            line.
          </p>
          <p>
            GitHub access tokens are stored server-side, encrypted at rest
            (Fernet, with key rotation), and are never exposed to the browser.
            They are passed to git in a request header, never in a clone URL or
            the repository&rsquo;s config.
          </p>
        </div>
      </section>

      <section id="ai" className="scroll-mt-24 pt-12">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          What the AI sees
        </h2>
        <div className="mt-5 space-y-4 text-[14.5px] leading-relaxed text-fog-300">
          <p>
            Quick and Standard scans use no AI. A Deep scan sends each finding
            (title, file, lines, masked evidence) to the workspace&rsquo;s model
            provider, and the triage agent reads excerpts of your source code
            around code findings to decide whether they are exploitable. Fix
            with AI sends the files it changes. Every excerpt passes through the
            same credential masks first.
          </p>
          <p>
            The provider is Anthropic or OpenAI under their API terms (no
            training on API data), or a local model you run, in which case no
            code leaves your network. The full list of subprocessors is in the{" "}
            <a href="/privacy#subprocessors" className="text-iris-300 underline underline-offset-4 hover:text-iris-200">
              privacy policy
            </a>
            .
          </p>
        </div>
      </section>

      <section className="pt-12">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          What Vemirix will not do
        </h2>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            {
              t: "Execute your code",
              b: "Analysis is static. No install, no build, no test run, no import of your modules.",
            },
            {
              t: "Touch systems you have not authorized",
              b: "Checks of a live site run only on a domain you have proved you own (DNS or file verification), and send a handful of harmless requests.",
            },
            {
              t: "Act on findings without you",
              b: "Reading, analyzing and proposing are automated. Fix with AI opens a pull request for you to review; it never pushes to your default branch or merges.",
            },
            {
              t: "Send raw secrets to a model",
              b: "Evidence is masked before storage, and every code excerpt is masked again before a model reads it.",
            },
          ].map((x) => (
            <Card key={x.t} className="p-5">
              <p className="text-[14px] font-medium text-fog-100">{x.t}</p>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog-400">
                {x.b}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section className="pt-12">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          Known limitations
        </h2>
        <p className="mt-4 text-[14.5px] leading-relaxed text-fog-300">
          Stated plainly, because a security vendor that publishes only its
          strengths is telling you something about its judgment.
        </p>
        <ul className="mt-5 space-y-3">
          {[
            "Static analysis cannot prove reachability. A finding marked high may still be unreachable in your deployment, and a clean scan is not proof of absence.",
            "Static analysis covers Python, JavaScript/TypeScript, Go, Java, Ruby, PHP and C#. Outside Python it follows request input through helper functions and across files by name matching, without type information, so some paths are missed. Rust, Kotlin, Swift and C/C++ code is not analysed.",
            "Our accuracy benchmark is written in-house. We also run every new rule on public open-source and deliberately vulnerable apps, but there is no independent audit of detection rates yet.",
            "The AI layer is optional and, when enabled, is a language model — it can be wrong. Its triage accuracy has not been measured on a public benchmark yet. None of it feeds back into the deterministic score.",
            "Scans from different workspaces run on the same worker, in separate temporary directories, not in separate containers. Self-hosting avoids sharing a worker at all.",
            "The encryption key for stored tokens lives in the service's environment, not a hardware-backed key store. It protects database dumps and backups, not a compromised server.",
            "No SOC 2 report or third-party penetration test yet.",
          ].map((l) => (
            <li key={l} className="flex gap-2.5 text-[14px] leading-relaxed text-fog-400">
              <Icon.Alert
                width={15}
                height={15}
                className="mt-1 shrink-0 text-[var(--color-sev-medium)]"
              />
              {l}
            </li>
          ))}
        </ul>
      </section>

      <section id="disclosure" className="scroll-mt-24 pt-12">
        <h2 className="text-[19px] font-semibold tracking-tight text-fog-100">
          Reporting a vulnerability
        </h2>
        <p className="mt-4 text-[14.5px] leading-relaxed text-fog-300">
          Email{" "}
          <a
            href="mailto:security@vemirix.com"
            className="text-iris-300 underline underline-offset-4 hover:text-iris-200"
          >
            security@vemirix.com
          </a>{" "}
          with a description and, if you have one, a proof of concept. We aim to
          acknowledge within two business days and to agree a disclosure timeline
          with you rather than impose one. Please do not test against other
          users&rsquo; workspaces or data.
        </p>
      </section>
    </div>
  );
}
