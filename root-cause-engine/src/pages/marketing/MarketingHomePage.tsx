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

export const CAPABILITIES: Capability[] = [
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

export const STEPS = [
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

export const SECURITY = [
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

export const ROADMAP: { heading: string; items: string[] }[] = [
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

export const BUILT_WITH = ["Spring Boot", "React", "TypeScript", "PostgreSQL", "JWT security", "Vite"];

/** A section's heading row: the head on the left, its one-line lede as a `#` comment beside it. */
function SectionHead({ title, lede }: { title: string; lede?: string }) {
  return (
    <div className="mb-10 grid gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-10">
      <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[40px]">{title}</h2>
      {lede && <p className="text-[17px] leading-relaxed text-[var(--color-text-muted)]"># {lede}</p>}
    </div>
  );
}

export function MarketingHomePage() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col">
      {/* Hero, split: the claim and the action on the left, one investigation typed as a session on the right. */}
      <section className="mx-auto grid w-full max-w-[1440px] items-center gap-10 px-5 pb-16 pt-10 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-12 lg:pb-20 lg:pt-12">
        <div className="flex flex-col gap-6">
          <h1 className="max-w-none text-[40px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[54px]">
            Find the root cause.
            <br />
            <span className="text-[var(--color-accent)]">Not just the symptom.</span>
            <span aria-hidden="true" className="caret ml-2" />
          </h1>
          <p className="max-w-[40ch] text-[18px] leading-relaxed text-[var(--color-text-secondary)]">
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
            className="link-dotted w-fit text-[16px]"
          >
            Already have an account? Log in
          </button>
        </div>

        <div className="min-w-0">
          <ProductPreview />
          <p className="mt-2 text-[14px] text-[var(--color-text-muted)]">
            # Preview of the investigation view, shown with sample data.
          </p>
        </div>
      </section>

      {/* How the cause is found */}
      <section className="border-t border-[var(--color-border)] py-20">
        <div className="mx-auto grid w-full max-w-[1440px] items-center gap-12 px-5 sm:px-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[40px]">
              A red light is a symptom. The cause is further down.
            </h2>
            <p className="text-[17px] leading-relaxed text-[var(--color-text-secondary)]">
              When your website goes down, the real problem is often something it depends on. Root-Cause Engine
              keeps the chain between your parts, so when several things fail, you can tell which one failed first
              and what it took down with it.
            </p>
            <p className="text-[17px] leading-relaxed text-[var(--color-text-secondary)]">
              When several parts fail, it looks at who depends on whom and which failed first, then names the most
              likely cause with the evidence, how sure it is, and what to try. It is a best guess, and it says so.
            </p>
          </div>
          <CauseIllustration />
        </div>
      </section>

      {/* Capabilities: a reference, one capability per row, like a man page. */}
      <section className="border-t border-[var(--color-border)] py-20">
        <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-6">
          <SectionHead
            title="What it does today, and what is coming"
            lede="Each card is marked, so you always know what works now."
          />
          <ul className="border-t border-[var(--color-border-strong)]">
            {CAPABILITIES.map((cap) => (
              <li
                key={cap.title}
                className="grid gap-x-8 gap-y-2 border-b border-[var(--color-border)] py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_auto] md:items-baseline"
              >
                <span className="flex items-center gap-3 text-[19px] font-medium text-[var(--color-text-primary)] [font-stretch:112.5%]">
                  <cap.icon size={18} strokeWidth={1.75} className="shrink-0 text-[var(--color-accent)]" />
                  {cap.title}
                </span>
                <span className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{cap.description}</span>
                <span
                  className={cn(
                    "w-fit border px-2 py-0.5 text-[14px]",
                    cap.state === "live"
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                      : "border-dashed border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
                  )}
                >
                  {cap.state === "live" ? "Live" : "Coming soon"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* How it works: four steps printed like a tool's output, wide numbers parted by rules. */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-surface)] py-20">
        <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-6">
          <SectionHead
            title="How it works"
            lede={"From “I have a website” to “I can see what’s wrong” in four steps."}
          />
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li
                key={step.number}
                className={cn(
                  "flex flex-col gap-3 border-[var(--color-border)] py-5 sm:px-6",
                  i > 0 && "border-t sm:border-t-0 sm:border-l",
                  i === 2 && "sm:border-l-0 lg:border-l",
                )}
              >
                <span
                  className={cn(
                    "text-[64px] font-normal leading-none [font-stretch:112.5%]",
                    i === STEPS.length - 1 ? "text-[var(--color-accent)]" : "text-[var(--color-text-primary)]",
                  )}
                >
                  {step.number}
                </span>
                <span className="text-[19px] font-medium text-[var(--color-text-primary)]"># {step.title}</span>
                <span className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{step.description}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Security: a two-column ledger of rows. */}
      <section className="border-t border-[var(--color-border)] py-20">
        <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <div className="flex flex-col gap-3">
            <ShieldCheck size={26} strokeWidth={1.75} className="text-[var(--color-accent)]" />
            <h2 className="text-[34px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[40px]">
              Built to be careful with your data
            </h2>
          </div>
          <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {SECURITY.map((item) => (
              <div key={item.title} className="flex flex-col gap-1.5 border-t border-[var(--color-border-strong)] py-5">
                <dt className="text-[18px] font-medium text-[var(--color-text-primary)]">{item.title}</dt>
                <dd className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">{item.description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Roadmap: what is live reads as added lines; the rest as plain lines. */}
      <section className="border-t border-[var(--color-border)] py-20">
        <div className="mx-auto w-full max-w-[1440px] px-5 sm:px-6">
          <SectionHead title={"Where it is, and where it’s going"} lede="An honest list, so you know what to expect." />
          <div className="panels grid-cols-1 md:grid-cols-3">
            {ROADMAP.map((column, i) => (
              <div key={column.heading} className="flex flex-col">
                <span
                  className={cn(
                    "border-b border-[var(--color-border-strong)] px-5 py-3 text-[17px] font-medium",
                    i === 0 ? "text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]",
                  )}
                >
                  {column.heading}
                </span>
                <ul className="flex flex-col py-2 text-[15.5px]">
                  {column.items.map((item) => (
                    <li
                      key={item}
                      className={i === 0 ? "diff-add px-5 py-1" : "px-5 py-1 text-[var(--color-text-secondary)]"}
                    >
                      {i === 0 ? item : `  ${item}`}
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
        <div className="mx-auto grid w-full max-w-[1440px] items-end gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col gap-5">
            <h2 className="text-[38px] font-medium leading-[1.12] text-[var(--color-text-primary)] sm:text-[46px]">
              Connect your first website in a minute.
            </h2>
            <p className="text-[17px] leading-relaxed text-[var(--color-text-muted)]"># Free to try. No card needed.</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="md" variant="primary" className="px-5" onClick={() => navigate("/signup")}>
                Start Free Trial
              </Button>
              <Button size="md" variant="secondary" className="px-5" onClick={() => navigate("/docs")}>
                Read the docs
              </Button>
            </div>
          </div>
          <div className="well flex flex-col gap-3 p-5">
            <span className="text-[15px] text-[var(--color-text-muted)]"># Built with</span>
            <ul className="flex flex-col text-[16px]">
              {BUILT_WITH.map((tech) => (
                <li key={tech} className="border-b border-[var(--color-border)] py-1.5 text-[var(--color-text-secondary)] last:border-b-0">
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
