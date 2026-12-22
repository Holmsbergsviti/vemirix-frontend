import type { Metadata } from "next";
import { LegalPage, LegalSection, SubprocessorTable } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Data processing addendum",
  description: "How Vemirix processes personal data on behalf of its customers.",
};

export default function DpaPage() {
  return (
    <LegalPage
      label="Legal"
      title="Data processing addendum"
      updated="22 December 2026"
      intro={
        <p>
          This addendum applies when Vemirix processes personal data on your
          behalf, for example names and emails that appear in your code or commit
          history. It forms part of the <a className="text-iris-300 underline underline-offset-4" href="/terms">terms of service</a>.
          For a signed copy, write to <a className="text-iris-300 underline underline-offset-4" href="mailto:privacy@vemirix.com">privacy@vemirix.com</a>.
        </p>
      }
    >
      <LegalSection title="Roles">
        <p>You are the controller of the personal data in the repositories you connect. Vemirix is your processor and acts only on your documented instructions: running the scans, reports and fixes you request.</p>
      </LegalSection>

      <LegalSection title="What is processed">
        <ul>
          <li><b>Subjects:</b> your workspace members, and people named in your code or git history (authors, committers, anyone whose data appears in files).</li>
          <li><b>Data:</b> names, email addresses, user names, and any personal data contained in source files or commit metadata.</li>
          <li><b>Duration:</b> repository content only for the length of a scan; findings while your workspace exists or until you ask for deletion.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Our commitments">
        <ul>
          <li>Process the data only to provide the service, never for our own purposes or to train models.</li>
          <li>Keep it confidential, and limit access to the people who run the service.</li>
          <li>Protect it with the measures on the <a href="/security">security page</a>: encryption in transit, encrypted tokens at rest, masked credentials, no execution of your code, and clones deleted after each scan.</li>
          <li>Tell you without undue delay, and within 72 hours of becoming aware, of a breach affecting your data.</li>
          <li>Help you answer requests from data subjects and regulators.</li>
          <li>Delete or return your data when the service ends, at your choice.</li>
          <li>Give you the information you need to check we keep these commitments.</li>
        </ul>
      </LegalSection>

      <LegalSection id="subprocessors" title="Subprocessors">
        <p>You authorize the subprocessors below. We bind each to data protection terms at least as protective as these, and will give notice before adding one that receives source code, so you can object.</p>
        <SubprocessorTable />
      </LegalSection>

      <LegalSection title="Transfers">
        <p>Some subprocessors process data in the United States. Where the law requires it, transfers rely on the European Commission&rsquo;s Standard Contractual Clauses or an equivalent safeguard.</p>
      </LegalSection>
    </LegalPage>
  );
}
