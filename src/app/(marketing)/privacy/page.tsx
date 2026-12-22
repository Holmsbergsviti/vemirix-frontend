import type { Metadata } from "next";
import { LegalPage, LegalSection, SubprocessorTable } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Vemirix collects, why, who processes it, how long it is kept and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      label="Legal"
      title="Privacy policy"
      updated="22 December 2026"
      intro={
        <p>
          Vemirix scans source code for security problems. This page says what
          we collect to do that, what we do with it, who else touches it, and
          how to get it deleted. Questions go to{" "}
          <a className="text-iris-300 underline underline-offset-4" href="mailto:privacy@vemirix.com">privacy@vemirix.com</a>.
        </p>
      }
    >
      <LegalSection title="What we collect">
        <ul>
          <li><b>Account data:</b> your name, email address, a bcrypt hash of your password if you sign up with one, and your GitHub user name and id if you sign in with GitHub.</li>
          <li><b>GitHub access tokens:</b> the tokens GitHub issues when you connect it, encrypted at rest. They are used only to read the repositories you connect and, when you ask for it, to open a pull request or post a check.</li>
          <li><b>Repository content, briefly:</b> a repository is cloned into a temporary directory for the length of a scan and deleted when the scan ends. We do not keep a copy of your code.</li>
          <li><b>Scan results:</b> findings (rule, severity, file path, line numbers and a short evidence snippet with credentials masked), risk scores, the architecture map and generated reports.</li>
          <li><b>Workspace settings:</b> members, roles, invites, schedules, webhook addresses, API keys (stored as hashes) and verified domains.</li>
          <li><b>Operational logs:</b> request and error logs kept by our hosting providers, which include IP addresses.</li>
        </ul>
        <p>We do not use advertising or tracking cookies. The dashboard stores your sign-in session in your browser.</p>
      </LegalSection>

      <LegalSection title="Why we use it">
        <p>To run the service you asked for: sign you in, scan the repositories you connect, show and report the results, and keep the service secure. We do not sell personal data, and we do not use your code or findings to train AI models.</p>
      </LegalSection>

      <LegalSection id="ai" title="AI providers">
        <p>
          Quick and Standard scans use no AI. A Deep scan sends findings and masked
          excerpts of the source code around them to the workspace&rsquo;s model
          provider; Fix with AI sends the files it needs to change. Credentials are
          masked first. Anthropic and OpenAI do not train on data sent through their
          APIs under their commercial terms. A self-hosted Vemirix can use a local
          model instead, and then no code leaves your network.
        </p>
      </LegalSection>

      <LegalSection id="subprocessors" title="Who processes data for us">
        <SubprocessorTable />
        <p>We will update this list before adding a subprocessor that receives source code.</p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <ul>
          <li>Repository clones: deleted at the end of each scan, whether it succeeds or fails.</li>
          <li>Scan results and reports: kept while your workspace exists so you can see history and trends. Removing a repository hides it; to erase its results, ask us.</li>
          <li>Account and workspace data: kept until you ask us to delete the account or workspace.</li>
          <li>Sign-out records and expired tokens: purged automatically once expired.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can ask for a copy of your data, a correction, or its deletion by
          writing to <a href="mailto:privacy@vemirix.com">privacy@vemirix.com</a>.
          We answer within 30 days. Deleting an account removes its workspaces,
          scan results and stored tokens. You can also revoke Vemirix&rsquo;s
          access at any time in your GitHub settings.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          How we protect code and credentials, and what we do not yet do, is on the{" "}
          <a href="/security">security page</a>. If we learn of a breach affecting
          your data we will tell you without undue delay.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>We will post changes here with a new date, and email workspace owners about material ones.</p>
      </LegalSection>
    </LegalPage>
  );
}
