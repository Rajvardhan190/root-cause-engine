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
import { motion } from "framer-motion";
import type { ComponentType, RefObject } from "react";
import { useNavigate } from "react-router-dom";
import { CauseIllustration } from "../../components/marketing/CauseIllustration";
import { ProductPreview } from "../../components/marketing/ProductPreview";
import { Reveal, StaggerGroup, StaggerItem } from "../../components/motion/Reveal";
import { Button } from "../../components/ui/Button";
import { DemoButton } from "../../components/demo/DemoButton";
import { useMagnetic } from "../../hooks/useMagnetic";

interface Capability {
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  title: string;
  description: string;
  /** "live" works today; "soon" is being built. Shown as a badge so nothing is overpromised. */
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

export function MarketingHomePage() {
  const navigate = useNavigate();
  const {
    ref: heroCtaRef,
    x: heroCtaX,
    y: heroCtaY,
    onMouseMove: heroCtaOnMouseMove,
    onMouseLeave: heroCtaOnMouseLeave,
  } = useMagnetic(0.25);
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="mx-auto flex max-w-6xl flex-col gap-12 px-5 pb-16 pt-14 sm:px-6 sm:pt-20 lg:flex-row lg:items-center lg:gap-10 lg:pb-24 lg:pt-28">
        <StaggerGroup className="flex flex-col gap-6 lg:w-[46%] lg:shrink-0">
          <StaggerItem>
            <span className="inline-flex w-fit items-center gap-1.5 rounded-xs border border-[var(--color-border-strong)] px-2 py-1 font-mono text-[13px] uppercase tracking-wider text-[var(--color-text-muted)]">
              Root-Cause Engine
            </span>
          </StaggerItem>
          <StaggerItem>
            <h1 className="text-[40px] font-semibold leading-[1.15] tracking-tight text-[var(--color-text-primary)] sm:text-[52px]">
              Find the root cause.
              <br />
              Not just the symptom.
            </h1>
          </StaggerItem>
          <StaggerItem className="max-w-md">
            <p className="text-[20px] leading-relaxed text-[var(--color-text-secondary)]">
              Connect your website, backend, server and database. Root-Cause Engine checks them for real, opens
              incidents by itself, and when something breaks, tells you which part most likely failed first and
              what to try.
            </p>
          </StaggerItem>
          <StaggerItem className="flex flex-wrap items-center gap-3">
            <motion.span
              ref={heroCtaRef as RefObject<HTMLSpanElement>}
              onMouseMove={heroCtaOnMouseMove}
              onMouseLeave={heroCtaOnMouseLeave}
              style={{ x: heroCtaX, y: heroCtaY, display: "inline-block" }}
            >
              <Button size="md" variant="primary" className="h-10 px-4 text-[19px]" onClick={() => navigate("/signup")}>
                Start Free Trial
              </Button>
            </motion.span>
            <DemoButton className="h-10 px-4 text-[19px]" />
          </StaggerItem>
          <StaggerItem>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="w-fit text-[17.5px] text-[var(--color-text-muted)] underline-offset-4 transition-colors hover:text-[var(--color-text-secondary)] hover:underline"
            >
              Already have an account? Log in
            </button>
          </StaggerItem>
        </StaggerGroup>

        <Reveal className="min-w-0 flex-1" delay={0.15}>
          <ProductPreview />
          <p className="mt-2 text-center text-[14.5px] text-[var(--color-text-muted)]">
            Preview of the investigation view, shown with sample data.
          </p>
        </Reveal>
      </section>

      {/* How the cause is found */}
      <section className="border-t border-[var(--color-border)] py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-6 lg:grid-cols-2">
          <Reveal className="flex flex-col gap-3">
            <h2 className="text-[32px] font-semibold text-[var(--color-text-primary)]">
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
          </Reveal>
          <Reveal delay={0.1}>
            <CauseIllustration />
          </Reveal>
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-surface)]/50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto mb-10 max-w-xl text-center">
            <h2 className="text-[32px] font-semibold text-[var(--color-text-primary)]">
              What it does today, and what is coming
            </h2>
            <p className="mt-2 text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
              Each card is marked, so you always know what works now.
            </p>
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => (
              <StaggerItem key={cap.title}>
                <motion.div
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.18 }}
                  className="flex h-full flex-col gap-2.5 rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-[var(--color-bg-raised)] text-[var(--color-accent-strong)]">
                      <cap.icon size={16} strokeWidth={1.75} />
                    </span>
                    <span
                      className={
                        cap.state === "live"
                          ? "rounded-xs border border-[var(--color-healthy)] px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-wider text-[var(--color-healthy-strong)]"
                          : "rounded-xs border border-dashed border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-wider text-[var(--color-text-muted)]"
                      }
                    >
                      {cap.state === "live" ? "Live" : "Coming soon"}
                    </span>
                  </div>
                  <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{cap.title}</span>
                  <span className="text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">
                    {cap.description}
                  </span>
                </motion.div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-[var(--color-border)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto mb-10 max-w-xl text-center">
            <h2 className="text-[32px] font-semibold text-[var(--color-text-primary)]">How it works</h2>
            <p className="mt-2 text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
              From &ldquo;I have a website&rdquo; to &ldquo;I can see what&rsquo;s wrong&rdquo; in four steps.
            </p>
          </Reveal>

          <StaggerGroup className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <StaggerItem key={step.number} className="flex flex-col gap-2">
                <span className="font-mono text-[28px] font-semibold text-[var(--color-text-muted)]">
                  {step.number}
                </span>
                <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{step.title}</span>
                <span className="text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">
                  {step.description}
                </span>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* Security */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-surface)]/50 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto mb-10 flex max-w-xl flex-col items-center gap-2 text-center">
            <ShieldCheck size={26} strokeWidth={1.75} className="text-[var(--color-accent-strong)]" />
            <h2 className="text-[32px] font-semibold text-[var(--color-text-primary)]">Built to be careful with your data</h2>
          </Reveal>
          <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SECURITY.map((item) => (
              <StaggerItem key={item.title} className="flex flex-col gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5">
                <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{item.title}</span>
                <span className="text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">{item.description}</span>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* Roadmap */}
      <section className="border-t border-[var(--color-border)] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <Reveal className="mx-auto mb-10 max-w-xl text-center">
            <h2 className="text-[32px] font-semibold text-[var(--color-text-primary)]">Where it is, and where it&rsquo;s going</h2>
            <p className="mt-2 text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
              An honest list, so you know what to expect.
            </p>
          </Reveal>
          <StaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ROADMAP.map((column) => (
              <StaggerItem key={column.heading} className="flex flex-col gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5">
                <span className="label-caps text-[var(--color-text-muted)]">{column.heading}</span>
                <ul className="flex flex-col gap-1.5 text-[18px] text-[var(--color-text-secondary)]">
                  {column.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden="true" className="text-[var(--color-text-muted)]">·</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* Built with + closing CTA */}
      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-surface)]/50 py-16 sm:py-20">
        <Reveal className="mx-auto flex max-w-2xl flex-col items-center gap-5 px-5 text-center sm:px-6">
          <h2 className="text-[32px] font-semibold text-[var(--color-text-primary)]">
            Connect your first website in a minute.
          </h2>
          <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
            Free to try. No card needed.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="md" variant="primary" className="h-10 px-4 text-[19px]" onClick={() => navigate("/signup")}>
              Start Free Trial
            </Button>
            <Button size="md" variant="secondary" className="h-10 px-4 text-[19px]" onClick={() => navigate("/docs")}>
              Read the docs
            </Button>
          </div>
          <div className="mt-4 flex flex-col items-center gap-2">
            <span className="label-caps text-[var(--color-text-muted)]">Built with</span>
            <ul className="flex flex-wrap items-center justify-center gap-2">
              {BUILT_WITH.map((tech) => (
                <li
                  key={tech}
                  className="rounded-xs border border-[var(--color-border-strong)] px-2 py-1 font-mono text-[14.5px] text-[var(--color-text-secondary)]"
                >
                  {tech}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
