import { Layers, Rocket, ServerCog, Wrench } from "lucide-react";
import { motion } from "framer-motion";
import type { ComponentType } from "react";
import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { Reveal, StaggerGroup, StaggerItem } from "../../components/motion/Reveal";
import { Button } from "../../components/ui/Button";

interface Solution {
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  audience: string;
  headline: string;
  points: string[];
}

const SOLUTIONS: Solution[] = [
  {
    icon: Wrench,
    audience: "Engineering Teams",
    headline: "Spend less time firefighting, more time building",
    points: [
      "Understand an incident's impact in under a minute",
      "Hand off investigations with the full evidence trail attached",
      "Stop context-switching between five monitoring tools",
    ],
  },
  {
    icon: ServerCog,
    audience: "SRE / DevOps",
    headline: "Cut time-to-resolution without adding headcount",
    points: [
      "Correlate metrics, logs, traces, and dependencies automatically",
      "See the blast radius of a failing service before touching anything",
      "Turn every incident into a documented, reusable investigation",
    ],
  },
  {
    icon: Layers,
    audience: "Platform Teams",
    headline: "Give every team the same reliable signal",
    points: [
      "One canonical service catalog everyone points to",
      "Consistent incident and dependency data across the org",
      "A foundation ready for real telemetry, not another silo",
    ],
  },
  {
    icon: Rocket,
    audience: "Growing Engineering Organizations",
    headline: "Keep visibility as your systems get more complex",
    points: [
      "Scales from a handful of services to a full dependency graph",
      "Onboard new engineers faster with a clear picture of the system",
      "Root-cause knowledge that doesn't live only in one person's head",
    ],
  },
];

export function SolutionsPage() {
  const navigate = useNavigate();

  return (
    <div>
      <PageHero
        eyebrow="Solutions"
        title="Built for the team that gets paged"
        description="Whoever ends up debugging an incident at 2am, Root-Cause Engine is built to get them to an answer faster."
      />

      <section className="py-16 sm:py-20">
        <StaggerGroup className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-5 sm:px-6 lg:grid-cols-2">
          {SOLUTIONS.map((solution) => (
            <StaggerItem key={solution.audience}>
              <motion.div
                whileHover={{ y: -3 }}
                transition={{ duration: 0.18 }}
                className="flex h-full flex-col gap-4 rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[var(--color-bg-raised)] text-[var(--color-accent-strong)]">
                    <solution.icon size={26} strokeWidth={1.75} />
                  </span>
                  <div>
                    <span className="block font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
                      {solution.audience}
                    </span>
                    <span className="block text-[22px] font-medium text-[var(--color-text-primary)]">
                      {solution.headline}
                    </span>
                  </div>
                </div>
                <ul className="flex flex-col gap-2">
                  {solution.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2 text-[19px] leading-relaxed text-[var(--color-text-secondary)]"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--color-accent)]" />
                      {point}
                    </li>
                  ))}
                </ul>
              </motion.div>
            </StaggerItem>
          ))}
        </StaggerGroup>
      </section>

      <section className="border-t border-[var(--color-border)] bg-[var(--color-bg-surface)]/50 py-16 text-center sm:py-20">
        <Reveal className="mx-auto flex max-w-xl flex-col items-center gap-4 px-5 sm:px-6">
          <h2 className="text-[33px] font-semibold text-[var(--color-text-primary)]">
            Find the setup that fits your team
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="md" variant="primary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/signup")}>
              Start Free Trial
            </Button>
            <Button size="md" variant="secondary" className="h-10 px-4 text-[20px]" onClick={() => navigate("/demo")}>
              Book a Demo
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
