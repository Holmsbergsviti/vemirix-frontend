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
            Repositories are cloned into an isolated, ephemeral directory on the
            scan worker. Nothing from the checkout is executed — no dependency
            install, no test run, no build step. The analysis is entirely static.
            The directory is destroyed when the job ends, on success or failure.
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
            GitHub access tokens are stored server-side and are never exposed to
            the browser. Encrypting them at rest with envelope encryption is a
            tracked hardening item, listed openly below rather than quietly
            omitted.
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
              b: "v1 analyzes repositories only. Any future dynamic testing requires proof of authorization for the specific target.",
            },
            {
              t: "Act on findings without you",
              b: "Reading, analyzing and proposing are automated. Changing code or touching a live system requires human approval.",
            },
            {
              t: "Send raw secrets to a model",
              b: "Evidence is masked before storage, and the stored form is what any prompt receives.",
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
            "Static analysis covers Python, JavaScript/TypeScript, Go, Java, Ruby, PHP and C#. Outside Python it follows request input within a file, not across files or through function calls. Rust, Kotlin, Swift and C/C++ code is not analysed.",
            "The AI layer is optional and, when enabled, is a language model — it can be wrong. Every explanation is grounded in the stored evidence, and none of it feeds back into the deterministic score.",
            "GitHub tokens are not yet encrypted at rest with a managed key. Tracked and prioritized.",
            "Access-token revocation on logout is not yet server-side; tokens expire after 30 minutes.",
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
