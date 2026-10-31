import { useEffect, useState } from "react";
import { Check, Circle } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import type { Service, ServiceLink } from "../../types/service";
import { fetchChannels } from "../../services/alertsApi";
import type { StatusPageSetting } from "../../services/statusPagesApi";

const DISMISS_KEY = "rootcause-engine.guide-dismissed";

interface GettingStartedPanelProps {
  services: Service[];
  links: ServiceLink[];
  pages: StatusPageSetting[];
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * A short checklist for someone new: connect a website, add the other parts,
 * see the chain, share a status page. It ticks itself off from what really
 * exists, hides itself once everything is done, and can be dismissed.
 */
export function GettingStartedPanel({ services, links, pages }: GettingStartedPanelProps) {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [channelCount, setChannelCount] = useState<number | null>(null);

  // Whether any alert channel exists, for the last step.
  useEffect(() => {
    let cancelled = false;
    fetchChannels()
      .then((list) => {
        if (!cancelled) setChannelCount(list.length);
      })
      .catch(() => {
        // Secondary data: the step simply stays unticked.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const projectParts = new Map<string, number>();
  for (const s of services) {
    if (s.project) projectParts.set(s.project, (projectParts.get(s.project) ?? 0) + 1);
  }

  const steps = [
    {
      done: services.some((s) => s.monitored && !s.builtin),
      title: "Connect your first website or app",
      hint: "Use “I have a website” or “I have an app” in Live monitors above.",
    },
    {
      done: [...projectParts.values()].some((n) => n >= 2),
      title: "Add the other parts: backend, server, database",
      hint: "Fill them in when connecting, or use “Add a part” on a project card.",
    },
    {
      done: links.length > 0,
      title: "See how the parts depend on each other",
      hint: "The chain picture on a project card shows it. Click any box for its details.",
    },
    {
      done: pages.some((p) => p.enabled),
      title: "Share a public status page",
      hint: "Click “Turn on public status page” on a project card and copy the link.",
    },
    {
      done: (channelCount ?? 0) > 0,
      title: "Get an alert when something breaks",
      hint: "Open Alerts in the sidebar, add Discord, Slack or Telegram, and press Send test.",
    },
  ];

  const allDone = steps.every((s) => s.done);
  if (dismissed || allDone) return null;

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Private window or blocked storage: it just comes back next visit.
    }
  }

  const doneCount = steps.filter((s) => s.done).length;

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Getting started</PanelTitle>
        <span className="font-mono text-[15.5px] text-[var(--color-text-muted)]">
          {doneCount} of {steps.length} done
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <ul className="flex flex-col gap-2">
          {steps.map((s) => (
            <li key={s.title} className="flex items-start gap-2.5">
              {s.done ? (
                <Check size={20} strokeWidth={2} className="mt-0.5 shrink-0 text-[var(--color-healthy-strong)]" />
              ) : (
                <Circle size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
              )}
              <div>
                <div
                  className={
                    s.done
                      ? "text-[18px] text-[var(--color-text-muted)] line-through"
                      : "text-[18.5px] text-[var(--color-text-primary)]"
                  }
                >
                  {s.title}
                </div>
                {!s.done && <div className="text-[15.5px] text-[var(--color-text-muted)]">{s.hint}</div>}
              </div>
            </li>
          ))}
        </ul>
        <div>
          <Button size="sm" variant="secondary" onClick={dismiss}>
            Hide this guide
          </Button>
        </div>
      </PanelBody>
    </Panel>
  );
}
