// What's new on Vemirix, newest first. To add an entry, put it at the top of
// the right day (or add a new day at the top). Keep the words user-facing:
// what changed for the person using Vemirix, not how it was built.

export type ChangeKind = "new" | "improved" | "fixed";

export interface Change {
  kind: ChangeKind;
  title: string;
  body: string;
}

export interface ChangelogDay {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  changes: Change[];
}

export const CHANGELOG: ChangelogDay[] = [
  {
    date: "2026-12-27",
    changes: [
      {
        kind: "improved",
        title: "More honest accuracy numbers",
        body: "The demo page now shows how Vemirix did on its first blind scan of outside apps it had never seen (52 of 93 issues found), and how it does on them now (91 of 93), instead of a score on our own test set.",
      },
    ],
  },
  {
    date: "2026-12-22",
    changes: [
      {
        kind: "improved",
        title: "A sharper, calmer look",
        body: "New typeface, softer depth on cards and buttons, and a cleaner home page and sign-in. Same layout and shortcuts, just easier on the eyes.",
      },
      {
        kind: "new",
        title: "Activity log with export",
        body: "Owners and admins can now see who did what in a workspace: sign-ins, members and invites, repositories, scans, dismissed and assigned findings, API keys, alerts and domains. Filter by type and period, and download it as CSV or JSON for an audit. Find it in Settings, under Activity.",
      },
      {
        kind: "new",
        title: "Privacy policy, terms and DPA",
        body: "Vemirix now has a privacy policy, terms of service and a data processing addendum, with the full list of companies that process data for us. Pricing and the security page now say exactly what the AI sees and what is not available yet.",
      },
      {
        kind: "improved",
        title: "Catches more of the bugs that matter",
        body: "Scans now find template injection (Jinja, EJS, Twig, SpEL and others), signing keys short enough to guess (like SECRET_KEY = 'secret'), Flask secret keys in code, and token checks that skip the signature. Commands built only from values already checked to be numbers or IP addresses are no longer flagged.",
      },
      {
        kind: "improved",
        title: "Clear warning when the dependency check could not run",
        body: "If the vulnerability database cannot be reached, the scan now says which packages were not checked instead of showing a clean result.",
      },
    ],
  },
  {
    date: "2026-12-21",
    changes: [
      {
        kind: "new",
        title: "Assign findings and track their status",
        body: "Give a finding to someone on your team and mark it open, in progress or fixed. It stays that way on the next scan. If a finding you marked fixed shows up again on the main branch, it goes back to open so nothing slips. Filter by \"Assigned to me\" on the Findings page to see your list.",
      },
      {
        kind: "new",
        title: "Fix with AI",
        body: "Open a code finding and press Fix with AI. Vemirix writes a small fix, scans the result again to see whether the problem is gone, and opens a pull request for you to review. You see the change and what was checked right on the finding. Nothing is merged for you. Leaked keys and outdated packages are not covered: those need rotating or upgrading.",
      },
      {
        kind: "new",
        title: "Every pull request checked automatically",
        body: "Install the Vemirix GitHub App and turn on Pull request checks in a repository's settings. Each pull request, forks included, is scanned against its base branch and gets a Vemirix check on GitHub: pass or fail, a short summary, and notes on the exact lines with new problems. Pick what fails the check (critical, high and up, medium and up) or choose report only. Make it a required check in branch protection to stop risky merges.",
      },
    ],
  },
  {
    date: "2026-12-09",
    changes: [
      {
        kind: "new",
        title: "Get told when a scan finds something new and serious",
        body: "Add a webhook in Settings, Alerts and Vemirix posts a message whenever a scan finds new critical or high findings that the last scan did not have. It works with Slack and Discord incoming webhooks as they are, and signs every request so your own tools can check it came from Vemirix. Send a test message before you rely on it.",
      },
      {
        kind: "new",
        title: "Scans that run themselves",
        body: "Turn on Automatic scans in a repository's Settings tab and Vemirix rescans its default branch every day or every week, so new problems show up without anyone remembering to scan. Each rescan runs with the access of the person who turned it on, and the repository list marks the ones on a schedule.",
      },
      {
        kind: "new",
        title: "Copy a fix prompt for your AI agent",
        body: "Every finding now has a Copy fix prompt button: a ready instruction with the problem, the location and what a good fix must do, to paste into Claude Code, Cursor or any coding agent. Leaked credentials never go into it, and it tells the agent to rotate the secret.",
      },
      {
        kind: "new",
        title: "One list of everything open",
        body: "A new Findings page gathers every open finding from every repository's latest scan in one list, worst first. Filter by severity, type or repository, search by title, path or CVE, open any finding in its scan, or download the list as CSV. Press g then f to get there.",
      },
      {
        kind: "new",
        title: "See what changed since the last scan",
        body: "A scan's Overview now starts with what is new and what is fixed since the previous scan of the same branch, and how much the risk moved. Pick any earlier scan to compare with instead. Each repository in the list now shows a small line of how its risk moved over its last scans, and the list can be downloaded as a CSV.",
      },
      {
        kind: "new",
        title: "Pin, group and drag your repositories into order",
        body: "Pin the repositories you care about most to the top, file the rest under groups like Payments or Platform, and drag rows into your own order. Sort by risk, name, most findings or most recently scanned, filter to the ones that need attention or were never scanned, and select several to scan, pin or move together. Your layout is shared with your team, and pinned repositories come first in the sidebar too.",
      },
      {
        kind: "new",
        title: "Take findings with you",
        body: "Download the findings you are looking at as CSV or JSON, copy any finding as Markdown for a ticket or chat, or open a GitHub issue for it with one click. Leaked credentials are never copied out: their evidence stays in Vemirix.",
      },
      {
        kind: "new",
        title: "Keyboard shortcuts",
        body: "Press ? anywhere in the dashboard to see them all. Press g then r for Repositories, g then o for the Overview, g then s for Settings.",
      },
      {
        kind: "improved",
        title: "Faster repository lists",
        body: "The repository page, sidebar and Ctrl+K search now load every repository's latest score in one go, instead of asking for each repository on its own.",
      },
      {
        kind: "improved",
        title: "A bigger map, and full screen keeps every panel",
        body: "The Map tab now uses the full width and most of the height of the page, with the findings panel opening only when you pick a box. Full screen keeps the list on the left and the details on the right, like the standalone viewer.",
      },
      {
        kind: "improved",
        title: "A sidebar that shows your repositories",
        body: "The left side now lists your repositories, worst first, each with its latest risk score and how many critical findings are open, so any repository is one click away. It is more compact, and your account button always stays on screen, even on long pages.",
      },
      {
        kind: "fixed",
        title: "Full screen on the map is real full screen",
        body: "The full-screen button on the architecture map now takes the map over your whole screen, not just its box. Press Esc to come back.",
      },
      {
        kind: "improved",
        title: "A scan page you can work in",
        body: "A scan now opens on an Overview with what to fix first, and every count on it opens the findings behind it. The Findings tab keeps the list and the open finding side by side, grouped by severity, file, type or component; move with j and k or the arrow keys. The Map tab shows the architecture with the selected box's findings beside it. Repository pages split into Latest scan, History and Settings, the dashboard starts with what needs you, and Ctrl+K (Cmd+K on a Mac) jumps to any page, repository or finding.",
      },
      {
        kind: "new",
        title: "A map of your code on every scan",
        body: "Every scan now draws how your app fits together: its routes, services, databases, queues and outside services, and the flow from each entry point. Every finding is pinned to the part of the code it lives in, with purple badges for security issues. Scans also look for logic bugs, such as two requests spending the same balance, negative amounts that turn a charge into a refund, or cents lost when money is rounded. Logic bugs count toward the risk score. Click a box to see its findings, or use Show on map on any finding.",
      },
      {
        kind: "improved",
        title: "Finds access and upload bugs in Java and Spring apps",
        body: "Scans now find write routes that skip the role check their neighbours have, sign-up or invite forms that let a user pick their own role, forms left outside the CSRF check or with CSRF switched off, uploads kept with whatever file type the uploader chose (also in Node.js and Python), trust-all certificate checks, and passwords written to logs. XML imports that echo the parsed text are now rated high. Parsing a URL is no longer reported as a server-side request.",
      },
      {
        kind: "improved",
        title: "Sharper checks for Node.js apps",
        body: "Scans of JavaScript and TypeScript code now find prototype pollution in merge helpers, comments or profiles turned into HTML without escaping, regular expressions that a crafted string can freeze, tokens that pick their own signature check, and forms that let a user set any field. Redirects to your own pages and safely built SQL lists are no longer reported as problems.",
      },
    ],
  },
  {
    date: "2026-12-09",
    changes: [
      {
        kind: "improved",
        title: "Back and forward buttons, and less text",
        body: "Every dashboard page now has Back and Forward buttons at the top, and detail pages have a button to go up a level. A scan page can step to the older or newer scan of the same repository. Long explanations across the dashboard were cut down to the essentials.",
      },
    ],
  },
  {
    date: "2026-12-08",
    changes: [
      {
        kind: "fixed",
        title: "Risk band matches the worst finding",
        body: "A scan with several high findings and nothing critical could score above 80 and be labelled Critical risk next to 0 critical findings. The label now never names a worse level than the worst open finding, so it reads High. The score itself is unchanged.",
      },
      {
        kind: "improved",
        title: "Catches more injection and access bugs in Python web apps",
        body: "Scans now find SQL queries that customer input is pasted into piece by piece, pages that show any record to any signed-in user who changes the number in the address, and requests to customer-chosen addresses made through a helper function. Passwords stored with MD5 or SHA-1 are now called out as weak password hashing, and a file served by its numeric ID is no longer reported as path traversal.",
      },
    ],
  },
  {
    date: "2026-10-29",
    changes: [
      {
        kind: "new",
        title: "Add Vemirix to Claude as a connector",
        body: "In claude.ai or Claude Desktop, add a custom connector with your Vemirix MCP address. You sign in to Vemirix, pick a workspace and what Claude may do, and that is it: no API key to copy. The connection is listed on the Agents page, where you can disconnect it at any time.",
      },
      {
        kind: "improved",
        title: "Finds more leaked passwords and risky Python code",
        body: "Scans now catch database passwords inside connection addresses, passwords written straight into Compose and other config files, framework secret keys like Django's SECRET_KEY, and npm tokens. In Python code they now also catch requests to addresses a customer chose, file paths built from customer input, and sign-in tokens whose signature is never checked.",
      },
      {
        kind: "improved",
        title: "Fair use limit for API keys",
        body: "Each API key can make up to 120 requests a minute. An agent that goes over is told how long to wait, and other keys are not affected.",
      },
      {
        kind: "new",
        title: "Let an AI agent dismiss findings",
        body: "API keys can now be allowed to dismiss and restore findings. Tick Can dismiss and restore findings when you create a key, and an agent like Claude Code can mark a finding it checked in the code as a false positive or an accepted risk. It must say why, and each dismissal names the key that made it, so you can review and undo it from the repository page.",
      },
      {
        kind: "new",
        title: "Sign out everywhere",
        body: "Settings has a new Sign out everywhere button that ends your Vemirix session on every browser and device at once. Signing out now also ends the session on the server, not just in your browser.",
      },
      {
        kind: "new",
        title: "Dismiss a finding",
        body: "Open a finding and press Dismiss to mark it a false positive or an accepted risk, with an optional reason for your team. It leaves the score straight away, and later scans of that repository leave it out too. Changed your mind? Count it again from the finding, or stop dismissing it from the repository page.",
      },
    ],
  },
  {
    date: "2026-10-28",
    changes: [
      {
        kind: "new",
        title: "Connect AI agents like Claude Code and Cursor",
        body: "The Agents page now lets you create API keys and connect an AI agent to Vemirix in one step. Your agent can start scans, wait for them, read the findings and then fix the code. Keys can be read-only, expire on a date you pick, and can be revoked at any time.",
      },
      {
        kind: "new",
        title: "AI summary and fix plan on the scan page",
        body: "Deep scans now show the AI's plain-language summary (top risks, what to fix before the next deploy, what is done well) and an ordered fix plan with how to check each fix, right on the scan page. Before, they only appeared in the PDF.",
      },
      {
        kind: "improved",
        title: "Scan pages follow a running scan",
        body: "Open a scan while it is still running and the page now updates by itself and shows the findings when it finishes. You can cancel it from there too.",
      },
      {
        kind: "fixed",
        title: "PDF download works after a long break",
        body: "Downloading a report from a tab left open for more than half an hour failed with a sign-in error. It now renews your session first, and the file downloads with a proper name instead of opening a pop-up that browsers could block.",
      },
      {
        kind: "improved",
        title: "Connecting repositories",
        body: "The repository picker now marks the ones already connected, closes with Escape, and can load more than the first 50 repositories from GitHub. Detaching a repository asks first.",
      },
      {
        kind: "fixed",
        title: "Phone layout fixes",
        body: "The repository page, domain verification and the docs page no longer scroll sideways on a phone, and the scan controls wrap onto a second line.",
      },
      {
        kind: "improved",
        title: "Stricter browser security for the dashboard",
        body: "Vemirix now tells your browser to only run its own code, only talk to the Vemirix API, and never load inside another site's frame. Dashboard pages are kept out of search engines, and each page has its own tab title.",
      },
      {
        kind: "improved",
        title: "A real error page",
        body: "If a page fails to load, you now get a clear message with a Try again button instead of a blank screen, and in the dashboard the sidebar stays usable.",
      },
    ],
  },
  {
    date: "2026-10-16",
    changes: [
      {
        kind: "new",
        title: "Try Vemirix without an account",
        body: "A new Demo page lets anyone run a sample scan, read the AI agent's verdicts, download a sample PDF report and click through the whole dashboard with sample data. Nothing connects to GitHub, and it ends when you close the tab.",
      },
    ],
  },
  {
    date: "2026-10-15",
    changes: [
      {
        kind: "fixed",
        title: "Cancel a running scan after reloading",
        body: "If you reloaded the repository page while a scan was running, the Cancel button disappeared and you couldn't start a new scan because one was still in progress. The page now picks the running scan back up, so you can watch it or cancel it.",
      },
      {
        kind: "improved",
        title: "Nicer confirmation dialogs",
        body: "Confirmations like removing a domain or a member now use a clear in-app dialog that matches the rest of Vemirix, instead of the browser's plain pop-up. Press Enter to confirm or Escape to cancel.",
      },
      {
        kind: "new",
        title: "Live mode",
        body: "A new scan mode that actively probes your running site, not just reads it: it checks which HTTP methods the server allows and whether it reflects input back unescaped. It only runs against a domain you have verified, and only when your server has turned live scans on.",
      },
      {
        kind: "new",
        title: "Pull request mode",
        body: "Scan a branch and see only the problems it introduces against its base, not everything already there. A fast check for a pull request. Pick it next to the branch and choose the base to compare against.",
      },
      {
        kind: "new",
        title: "More languages for dependency checks",
        body: "Swift, Dart/Flutter and Elixir projects now get their dependencies checked for known vulnerabilities.",
      },
      {
        kind: "new",
        title: "Gradle dependencies are checked",
        body: "Java and Kotlin projects built with Gradle now get their dependencies checked for known vulnerabilities, just like Maven, npm and pip projects.",
      },
    ],
  },
  {
    date: "2026-10-14",
    changes: [
      {
        kind: "new",
        title: "Pick how deep a scan goes",
        body: "Choose quick, standard or deep when you start a scan. Quick gives you an answer fast; deep digs through more history and code paths.",
      },
      {
        kind: "improved",
        title: "Far fewer false alarms",
        body: "We reworked how findings are judged: dev-only packages, safe uses of random numbers, fixed-path XML parsing and similar patterns no longer show up as problems.",
      },
      {
        kind: "new",
        title: "AI triage agent",
        body: "An AI agent now reviews each finding and tells you whether it looks real, with its reasoning shown next to the finding. It can run on a free local model through Ollama.",
      },
      {
        kind: "new",
        title: "Scan any branch and invite teammates by link",
        body: "Pick which branch to scan, share an invite link to add members to your workspace, and follow clearer steps when verifying a domain.",
      },
      {
        kind: "new",
        title: "Risk over time",
        body: "The overview now shows a chart of your workspace's risk day by day, so you can see whether things are getting better.",
      },
      {
        kind: "improved",
        title: "Clearer scan history",
        body: "The scan history on each repository shows every severity, how long the scan took, and when it finished.",
      },
      {
        kind: "improved",
        title: "PDF reports that read like a document",
        body: "Downloaded reports are laid out for printing, with a summary up front and long file paths that no longer break the page.",
      },
    ],
  },
  {
    date: "2026-10-13",
    changes: [
      {
        kind: "new",
        title: "Tracking input across files",
        body: "Vemirix now follows user input through function calls and across files, so it catches issues where the input arrives in one place and is misused in another.",
      },
      {
        kind: "new",
        title: "Secrets hidden in git history",
        body: "Passwords and keys that were deleted from the code but are still in old commits are now found, with the commit they live in.",
      },
      {
        kind: "new",
        title: "More languages",
        body: "Code analysis now covers JavaScript/TypeScript, Go, Java, Ruby, PHP and C#, on top of Python.",
      },
    ],
  },
  {
    date: "2026-09-27",
    changes: [
      {
        kind: "new",
        title: "Scan your live site",
        body: "Once you verify you own a domain, a scan can also check the running deployment, not just the code.",
      },
    ],
  },
  {
    date: "2026-09-23",
    changes: [
      {
        kind: "new",
        title: "Domain verification",
        body: "Prove you own a domain before Vemirix touches it over the network. Nothing outside your verified domains is ever contacted.",
      },
      {
        kind: "new",
        title: "Eight language ecosystems",
        body: "Secrets and dependency checks now work across eight package ecosystems.",
      },
    ],
  },
  {
    date: "2026-09-22",
    changes: [
      {
        kind: "improved",
        title: "GitHub tokens encrypted at rest",
        body: "The GitHub access Vemirix stores for you is now encrypted in the database.",
      },
    ],
  },
];
