import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms for using Vemirix.",
};

export default function TermsPage() {
  return (
    <LegalPage
      label="Legal"
      title="Terms of service"
      updated="22 December 2026"
      intro={<p>These terms cover your use of Vemirix. By creating an account you accept them. If you use Vemirix for a company, you accept them for that company.</p>}
    >
      <LegalSection title="The service">
        <p>Vemirix scans code repositories and, where you verify a domain, the public site that serves it, and reports security findings. It is in early access: features change, and paid plans are not on sale yet.</p>
      </LegalSection>

      <LegalSection title="What you may scan">
        <ul>
          <li>Only repositories you own or are authorized to have analysed.</li>
          <li>Only live sites on domains you have verified you control. Do not use Vemirix to probe systems that are not yours.</li>
          <li>Do not try to reach other customers&rsquo; data, overload the service, or get around its limits. Report vulnerabilities in Vemirix itself to <a href="mailto:security@vemirix.com">security@vemirix.com</a> instead.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your content">
        <p>Your code and your findings stay yours. You give us permission to process them only to provide the service to you, as described in the <a href="/privacy">privacy policy</a>. When you use Fix with AI, the pull request it opens is a suggestion: you decide whether to merge it.</p>
      </LegalSection>

      <LegalSection title="No guarantee of completeness">
        <p>Security scanning finds some problems, not all. A clean scan does not prove that code is secure, and a finding may turn out not to be exploitable. AI verdicts and fixes can be wrong; review them before you rely on them. Vemirix supports your security work and does not replace it.</p>
      </LegalSection>

      <LegalSection title="Availability and liability">
        <p>The service is provided as is during early access, without uptime commitments. To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability is limited to the amount you paid us in the twelve months before the claim.</p>
      </LegalSection>

      <LegalSection title="Ending">
        <p>You can stop using Vemirix at any time and ask us to delete your data. We may suspend accounts that break these terms, and will tell you why.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>We will post changes here with a new date and tell workspace owners about material ones. Questions: <a href="mailto:hello@vemirix.com">hello@vemirix.com</a>.</p>
      </LegalSection>
    </LegalPage>
  );
}
