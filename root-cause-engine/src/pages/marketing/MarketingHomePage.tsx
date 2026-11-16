import {
  Activity,
  Bell,
  Globe,
  Plug,
  Radar,
  Search,
  ShieldAlert,
  ShieldCheck,
  Waypoints,
} from "lucide-react";
import type { ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { CauseIllustration } from "../../components/marketing/CauseIllustration";
import { ProductPreview } from "../../components/marketing/ProductPreview";
import { Button } from "../../components/ui/Button";
import { DemoButton } from "../../components/demo/DemoButton";
import { cn } from "../../utils/cn";

interface Capability {
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  title: string;
  description: string;
  /** "live" works today; "soon" is being built. Shown as a chip so nothing is overpromised. */
  state: "live" | "soon";
}

const CAPABILITIES: Capability[] = [
  {
    icon: Plug,
    title: "Connect your whole setup",
    description:
      "Add your website, backend, server and database in one form. An app can report in with a secret key. Each part is checked for real.",
    state: "live",
  },
  {
    icon: Radar,
    title: "Service health",
    description:
      "Up or down, response time, uptime history and check results for every part, so you hear about a problem before your customers do.",
    state: "live",
  },
  {
    icon: ShieldAlert,
    title: "Automatic incidents",
    description:
      "When something goes down, an incident opens by itself and closes when it recovers. No one has to remember to file it.",
    state: "live",
  },
  {
    icon: Waypoints,
    title: "The dependency chain",
    description:
      "See which part depends on which, drawn as a picture, so you can tell the thing that broke from the things it took down.",
    state: "live",
  },
  {
    icon: Globe,
    title: "Public status page",
    description:
      "Share one link that shows whether your project is up. It never shows addresses or anything private.",
    state: "live",
  },
  {
    icon: Search,
    title: "Automatic root cause",
    description:
      "Names the likely cause from the dependency chain and the order things failed in, with the evidence, a confidence level, and suggested fixes.",
    state: "live",
  },
  {
    icon: Bell,
    title: "Alerts",
    description:
      "A message on Discord, Slack, Telegram or email the moment something breaks, with the likely cause in it. One outage sends one message.",
    state: "live",
  },
  {
    icon: Activity,
    title: "Server metrics & logs",
    description: "A tiny agent reports CPU, memory and disk, and your app can send its log lines to read next to an incident.",
    state: "live",
  },
  {
    icon: Activity,
    title: "Request traces",
    description: "Your app can send the path of a request, step by step, and you see where the time went or which step failed.",
    state: "live",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Connect",
    description: "Tell it about your website or app, and its backend, server and database.",
  },
  {
    number: "02",
    title: "Watch",
    description: "Every part is checked for real, and your app can report its own speed and errors.",
  },
  {
    number: "03",
    title: "Detect",
    description: "When something fails, an incident opens by itself and the dependency chain lights up.",
  },
  {
    number: "04",
    title: "Find the cause",
    description: "It names the part that most likely failed first, shows the evidence, and suggests what to try.",
  },
];

const SECURITY = [
  {
    title: "API keys are stored hashed",
    description: "Your app's key is shown once. Only a one-way hash is kept, so a leaked database reveals no working keys.",
  },
  {
    title: "No database passwords",
    description: "We check that a database answers on its port. We never ask for, or store, your database login.",
  },
  {
    title: "Admin actions are logged",
    description: "Every role change, deletion and cleanup is written to an audit log, and admin routes are locked on the server.",
  },
  {
    title: "Public pages show no secrets",
    description: "A status page shows only status, uptime and incident times. Never addresses, hosts or keys.",
  },
];

const ROADMAP: { heading: string; items: string[] }[] = [
  {
    heading: "Live now",
    items: [
      "Website, backend, server and database checks",
      "Apps report with an API key",
      "Automatic incidents",
      "Dependency chain picture",
      "Public status pages",
      "Automatic root-cause analysis",
      "Suggested fixes, quick and proper",
      "Alerts on Discord, Telegram and email",
      "Admin console with audit log",
    ],
  },
  {
    heading: "Building next",
    items: ["Server CPU and memory", "Logs", "Request tracing"],
  },
  {
    heading: "Planned",
    items: ["Instant live updates", "Using release events in the analysis"],
  },
];

const BUILT_WITH = ["Spring Boot", "React", "TypeScript", "PostgreSQL", "JWT security", "Vite"];

/** A section's heading row: the head on the left, its one-line lede beside it. */
function SectionHead({ title, lede }: { title: string; lede?: string }) {
  return (
    <div className="mb-10 grid gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-10">
      <h2 className="text-[40px] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--color-text-primary)]">{title}</h2>
      {lede && <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">{lede}</p>}
    </div>
  );
}

export function MarketingHomePage() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col">
      {/* Hero: the claim and the action on the left, one investigation on the right. */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-16 pt-10 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12 lg:pb-20 lg:pt-12">
        <div className="flex flex-col gap-6">
          <h1 className="max-w-none text-[44px] font-medium leading-[1.02] tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-[60px]">
            Find the root cause.
            <br />
            <span className="text-[var(--color-text-muted)]">Not just the symptom.</span>
          </h1>
          <p className="max-w-[34ch] text-[20px] leading-relaxed text-[var(--color-text-secondary)]">
            Connect your website, backend, server and database. Root-Cause Engine checks them for real, opens
            incidents by itself, and when something breaks, tells you which part most likely failed first and
            what to try.
          </p>
          <div className="flex flex-wrap items-start gap-3">
            <Button size="md" variant="primary" className="px-5" onClick={() => navigate("/signup")}>
              Start Free Trial
            </Button>
            <DemoButton className="px-5" />
          </div>
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="w-fit text-[17.5px] text-[var(--color-text-muted)] underline decoration-[var(--color-border-strong)] underline-offset-4 transition-colors hover:text-[var(--color-accent)] hover:decoration-[var(--color-accent)]"
          >
            Already have an account? Log in
          </button>
        </div>

        <div className="min-w-0">
          <ProductPreview />
          <p className="mt-2 text-[14.5px] text-[var(--color-text-muted)]">
            Preview of the investigation view, shown with sample data.
          </p>
        </div>
      </section>

      {/* How the cause is found */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-deep)] py-20">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 sm:px-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h2 className="text-[40px] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--color-text-primary)]">
              A red light is a symptom. The cause is further down.
            </h2>
            <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
              When your website goes down, the real problem is often something it depends on. Root-Cause Engine
              keeps the chain between your parts, so when several things fail, you can tell which one failed first
              and what it took down with it.
            </p>
            <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
              When several parts fail, it looks at who depends on whom and which failed first, then names the most
              likely cause with the evidence, how sure it is, and what to try. It is a best guess, and it says so.
            </p>
          </div>
          <CauseIllustration />
        </div>
      </section>

      {/* Capabilities: one surface, nine panels divided by hairlines. */}
      <section className="py-20">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <SectionHead
            title="What it does today, and what is coming"
            lede="Each card is marked, so you always know what works now."
          />
          <ul className="panels grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => (
              <li key={cap.title} className="flex flex-col gap-2.5 p-6">
                <div className="flex items-center justify-between gap-3">
                  <cap.icon size={20} strokeWidth={1.75} className="text-[var(--color-secondary)]" />
                  <span
                    className={cn(
                      "rounded-sm border px-2 py-0.5 text-[14px] font-medium",
                      cap.state === "live"
                        ? "border-[var(--color-border)] bg-[var(--color-healthy-muted)] text-[var(--color-healthy-strong)]"
                        : "border-dashed border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
                    )}
                  >
                    {cap.state === "live" ? "Live" : "Coming soon"}
                  </span>
                </div>
                <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{cap.title}</span>
                <span className="text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">{cap.description}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works: four steps on one rule, like a trail. */}
      <section className="border-t border-[var(--color-border)] py-20">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <SectionHead
            title="How it works"
            lede={"From “I have a website” to “I can see what’s wrong” in four steps."}
          />
          <ol className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {STEPS.map((step, i) => (
              <li key={step.number} className="flex flex-col gap-2 border-t border-[var(--color-border-strong)] pt-4">
                <span
                  className={cn(
                    "text-[28px] font-medium leading-none tracking-[-0.03em]",
                    i === STEPS.length - 1 ? "text-[var(--color-accent)]" : "text-[var(--color-text-muted)]",
                  )}
                >
                  {step.number}
                </span>
                <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{step.title}</span>
                <span className="text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">{step.description}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Security: a two-column ledger. */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-deep)] py-20">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <div className="flex flex-col gap-3">
            <ShieldCheck size={26} strokeWidth={1.75} className="text-[var(--color-secondary)]" />
            <h2 className="text-[40px] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--color-text-primary)]">
              Built to be careful with your data
            </h2>
          </div>
          <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {SECURITY.map((item) => (
              <div key={item.title} className="flex flex-col gap-1.5 border-t border-[var(--color-border)] py-5">
                <dt className="text-[21px] font-medium text-[var(--color-text-primary)]">{item.title}</dt>
                <dd className="text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">{item.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Roadmap */}
      <section className="py-20">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <SectionHead title={"Where it is, and where it’s going"} lede="An honest list, so you know what to expect." />
          <div className="panels grid-cols-1 md:grid-cols-3">
            {ROADMAP.map((column, i) => (
              <div key={column.heading} className="flex flex-col gap-3 p-6">
                <span
                  className={cn(
                    "text-[19px] font-medium",
                    i === 0 ? "text-[var(--color-healthy-strong)]" : "text-[var(--color-text-secondary)]",
                  )}
                >
                  {column.heading}
                </span>
                <ul className="flex flex-col gap-1.5 text-[18px] text-[var(--color-text-secondary)]">
                  {column.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden="true" className="text-[var(--color-text-muted)]">·</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing action + what it is built with */}
      <section className="border-t border-[var(--color-border)] py-20">
        <div className="mx-auto grid w-full max-w-6xl items-end gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col gap-5">
            <h2 className="text-[48px] font-medium leading-[1.02] tracking-[-0.03em] text-[var(--color-text-primary)]">
              Connect your first website in a minute.
            </h2>
            <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">Free to try. No card needed.</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="md" variant="primary" className="px-5" onClick={() => navigate("/signup")}>
                Start Free Trial
              </Button>
              <Button size="md" variant="secondary" className="px-5" onClick={() => navigate("/docs")}>
                Read the docs
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <span className="text-[17px] font-medium text-[var(--color-text-muted)]">Built with</span>
            <ul className="flex flex-wrap gap-2 lg:justify-end">
              {BUILT_WITH.map((tech) => (
                <li
                  key={tech}
                  className="rounded-sm border border-[var(--color-border-strong)] px-2.5 py-1 text-[15.5px] text-[var(--color-text-secondary)]"
                >
                  {tech}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
