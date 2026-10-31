import {
  Activity,
  Bell,
  GitBranch,
  Globe,
  Plug,
  Radar,
  ScrollText,
  Search,
  ShieldAlert,
  Waypoints,
} from "lucide-react";
import type { ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { Reveal, StaggerGroup, StaggerItem } from "../../components/motion/Reveal";
import { Button } from "../../components/ui/Button";

interface FeatureBlock {
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  title: string;
  body: string;
  /** "live" works today; "soon" is being built. */
  state: "live" | "soon";
}

const FEATURES: FeatureBlock[] = [
  {
    icon: Plug,
    title: "Connect your whole setup",
    body: "One form for your website, backend, server and database, or your app with a secret key. Fill in what you have; each part is checked for real and the parts are linked together for you.",
    state: "live",
  },
  {
    icon: Radar,
    title: "Service health",
    body: "Up or down, response time, 30-day uptime and a full history of checks for every part. Choose how often to check, which status code means up, and a word the page must contain.",
    state: "live",
  },
  {
    icon: ShieldAlert,
    title: "Automatic incidents",
    body: "When something fails two checks in a row, an incident opens by itself, and it resolves when the part recovers, with how long it was down.",
    state: "live",
  },
  {
    icon: Waypoints,
    title: "Dependency chain",
    body: "A picture of which part depends on which, colored by live status. A red line shows a dependency that is down, so you can see where a problem started.",
    state: "live",
  },
  {
    icon: Globe,
    title: "Public status page",
    body: "Share one link that shows whether your project is up, its uptime and recent incidents. It never shows addresses, hosts or keys, and you can switch it off any time.",
    state: "live",
  },
  {
    icon: Search,
    title: "Automatic root cause",
    body: "When several parts fail, it follows the dependency chain and the order things failed in to name the likely cause, with the evidence and a confidence level. It also suggests a quick fix and a proper fix, clearly marked as not guaranteed. A part that fails while everything it depends on is healthy is named as the problem itself.",
    state: "live",
  },
  {
    icon: Bell,
    title: "Alerts",
    body: "A message on Discord, Slack, Telegram or email the moment something breaks, with the likely cause, what else was affected and a first thing to try. If one failure takes several parts down, you get one message, not one per part. A short message follows when it recovers, and a part that keeps flapping can't flood you.",
    state: "live",
  },
  {
    icon: Activity,
    title: "Server metrics",
    body: "A tiny agent reports CPU, memory and disk for the machine behind your backend, shown on the service. Using it to name an overloaded server as the cause is planned.",
    state: "live",
  },
  {
    icon: ScrollText,
    title: "Logs",
    body: "Your app sends its log lines with its reports, and you read and filter them (all, warnings, errors) on the service. Kept for 7 days.",
    state: "live",
  },
  {
    icon: GitBranch,
    title: "Traces",
    body: "Your app sends the path of a request (its steps and how long each took), drawn across your connected services so you can see which step was slow or failed.",
    state: "live",
  },
];

const WORKS_WITH = ["Websites", "Backends and APIs", "Servers", "Databases", "Mobile and desktop apps"];

/**
 * Product overview page. It is public, so it deliberately uses no private
 * data: everything here is plain, honest copy, with each feature marked as
 * live today or coming soon.
 */
export function ProductPage() {
  const navigate = useNavigate();

  return (
    <div>
      <PageHero
        eyebrow="Product"
        title="One place to see why things break"
        description="Connect your website, backend, server and database. Root-Cause Engine checks them, opens incidents by itself, and when something breaks, names the part that most likely failed first."
      />

      <section className="border-b border-[var(--color-border)] py-6">
        <Reveal className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-2 px-5 sm:px-6">
          <span className="label-caps text-[var(--color-text-muted)]">Works with</span>
          {WORKS_WITH.map((item) => (
            <span
              key={item}
              className="rounded-xs border border-[var(--color-border-strong)] px-2 py-1 text-[17px] text-[var(--color-text-secondary)]"
            >
              {item}
            </span>
          ))}
        </Reveal>
      </section>

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <StaggerGroup className="grid grid-cols-1 gap-8 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <StaggerItem key={feature.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[var(--color-bg-raised)] text-[var(--color-accent-strong)]">
                  <feature.icon size={26} strokeWidth={1.75} />
                </span>
                <div className="flex flex-col gap-1.5">
                  <span className="flex flex-wrap items-center gap-2 text-[22px] font-medium text-[var(--color-text-primary)]">
                    {feature.title}
                    <span
                      className={
                        feature.state === "live"
                          ? "rounded-xs border border-[var(--color-healthy)] px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-wider text-[var(--color-healthy-strong)]"
                          : "rounded-xs border border-dashed border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[12px] uppercase tracking-wider text-[var(--color-text-muted)]"
                      }
                    >
                      {feature.state === "live" ? "Live" : "Coming soon"}
                    </span>
                  </span>
                  <span className="text-[19.5px] leading-relaxed text-[var(--color-text-secondary)]">
                    {feature.body}
                  </span>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-surface)]/50 py-16 text-center sm:py-20">
        <Reveal className="mx-auto flex max-w-xl flex-col items-center gap-4 px-5 sm:px-6">
          <h2 className="text-[33px] font-semibold text-[var(--color-text-primary)]">
            Connect your first website in a minute
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="md" variant="primary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/signup")}>
              Start Free Trial
            </Button>
            <Button size="md" variant="secondary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/docs")}>
              Read the docs
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
