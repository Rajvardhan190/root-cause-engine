import { PageHero } from "../../components/marketing/PageHero";

interface LegalPageProps {
  kind: "privacy" | "terms";
}

const CONTENT: Record<
  LegalPageProps["kind"],
  { eyebrow: string; title: string; description: string; sections: { heading: string; body: string[] }[] }
> = {
  privacy: {
    eyebrow: "Privacy",
    title: "What we keep, in plain words",
    description: "A short, honest summary of the data this app stores and what it does with it.",
    sections: [
      {
        heading: "What is stored",
        body: [
          "Your account: name, email, company, and a one-way hash of your password. Your password itself is never stored.",
          "What you connect: the addresses, hosts and ports you ask us to check, and the names of your projects.",
          "What we measure: the results of every check (up or down, how long it took), the incidents opened from them, and any events your app sends.",
          "Your app's API key is shown once. Only a one-way hash is kept.",
          "Alert channels you add (Discord or Slack webhook links, Telegram bot tokens, email addresses). The secret part is stored encrypted and is never shown again.",
          "Logs, traces and machine readings your app sends (kept 7 days) and notes you write on incidents.",
          "When you last signed in. If you switch on two-step login: its secret, encrypted, and one-way fingerprints of your recovery codes.",
          "For administrators: a log of admin actions (who changed what, and when).",
        ],
      },
      {
        heading: "How it is protected",
        body: [
          "Every account has its own private workspace: no other account can see your services, incidents, logs or channels.",
          "Optional two-step login with an authenticator app. Wrong passwords are limited, and new passwords are checked against known data leaks: only the first 5 characters of a fingerprint of the password are sent to Have I Been Pwned, never the password.",
          "Changing your password, or \"Sign out everywhere\", ends every other session.",
          "Reset codes are only ever sent to the account's own email, and are stored only as fingerprints.",
        ],
      },
      {
        heading: "Your choices",
        body: [
          "On the Account & security page you can download everything stored about your account, or delete the account and everything in it.",
        ],
      },
      {
        heading: "What is never stored",
        body: [
          "Database passwords or logins. We only check that a database accepts connections on its port.",
          "Your API key in readable form, after it has been shown once.",
          "Payment card details. Test payments go through the payment provider's own window.",
        ],
      },
      {
        heading: "Who can see it",
        body: [
          "Only you see your workspace. Administrators can manage accounts and projects in the admin console.",
          "A public status page, if you switch one on, shows only status, uptime and incident times. Never addresses, hosts, keys or incident details. Switching it off stops the link working.",
        ],
      },
      {
        heading: "What we don't do",
        body: [
          "No advertising, no selling of data, and no third-party tracking scripts.",
          "Deleting a project removes its services, check history and connections.",
        ],
      },
    ],
  },
  terms: {
    eyebrow: "Terms",
    title: "The ground rules, in plain words",
    description: "A short summary of how this app is meant to be used.",
    sections: [
      {
        heading: "Use it on things you own",
        body: [
          "Only add websites, servers and databases that you own or have permission to check. The app sends regular requests to whatever you add.",
        ],
      },
      {
        heading: "It is a portfolio project",
        body: [
          "Root-Cause Engine is a project that is still being built. Anything not finished yet is marked as coming soon.",
          "There is no promise that the service will always be available, so don't rely on it as your only way of knowing when something breaks.",
        ],
      },
      {
        heading: "Suggestions are not guarantees",
        body: [
          "When the app suggests a cause or a fix, that is an automatic best guess from the data it has. It may be wrong. Review it before you change anything on your systems.",
        ],
      },
      {
        heading: "Payments",
        body: ["Unless stated otherwise, payments run in the payment provider's test mode, and no real money is taken."],
      },
    ],
  },
};

/**
 * A short, plain-language privacy or terms page. These are honest summaries
 * of what the app really does, not formal legal documents.
 */
export function LegalPage({ kind }: LegalPageProps) {
  const page = CONTENT[kind];
  return (
    <div>
      <PageHero eyebrow={page.eyebrow} title={page.title} description={page.description} />
      <div className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-14 sm:px-6">
        {page.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-2">
            <h2 className="text-[26px] font-semibold text-[var(--color-text-primary)]">{section.heading}</h2>
            <ul className="flex list-disc flex-col gap-2 pl-6 text-[19.5px] leading-relaxed text-[var(--color-text-secondary)]">
              {section.body.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="border-t border-[var(--color-border)] pt-6 text-[16.5px] text-[var(--color-text-muted)]">
          This is a plain-language summary of how this project works, not legal advice.
        </p>
      </div>
    </div>
  );
}
