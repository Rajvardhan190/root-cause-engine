import { useState } from "react";
import { Globe, Smartphone } from "lucide-react";
import type { Service } from "../../types/service";
import { ProjectConnectForm } from "./ProjectConnectForm";

interface AddMonitorWizardProps {
  /** Called after anything changes so the page re-fetches. */
  onChanged: () => void;
  /** Called with the first service created when the user clicks Done, so the page can select it. */
  onCreated?: (service: Service) => void;
}

type ProjectKind = "website" | "app";

const OPTIONS: { kind: ProjectKind; title: string; text: string; icon: typeof Globe }[] = [
  {
    kind: "website",
    title: "I have a website",
    text: "Connect your website, backend, server and database together in one go.",
    icon: Globe,
  },
  {
    kind: "app",
    title: "I have an app",
    text: "Connect your app with a key, plus its backend, server and database.",
    icon: Smartphone,
  },
];

/**
 * The way to add something to monitor: pick "I have a website" or "I have an
 * app", then fill in the parts you have (every part is optional). Each part
 * is created, checked for real, and linked into the chain automatically, so
 * connecting just one thing (a single website, a single database) is simply
 * the same form with one field filled in.
 */
export function AddMonitorWizard({ onChanged, onCreated }: AddMonitorWizardProps) {
  const [kind, setKind] = useState<ProjectKind | null>(null);

  if (kind) {
    return (
      <ProjectConnectForm
        kind={kind}
        onBack={() => setKind(null)}
        onChanged={onChanged}
        onDone={(first) => {
          setKind(null);
          if (first) onCreated?.(first);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-sm border border-[var(--color-border)] p-3">
      <span className="label-caps text-[var(--color-text-muted)]">Add something to monitor</span>
      <div className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map(({ kind: k, title, text, icon: Icon }) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className="flex flex-col items-start gap-1.5 rounded-sm border border-[var(--color-accent)] bg-[var(--color-accent-muted)] p-3 text-left transition-colors hover:brightness-110"
          >
            <Icon size={22} strokeWidth={1.75} className="text-[var(--color-accent-strong)]" />
            <span className="text-[19.5px] font-medium text-[var(--color-text-primary)]">{title}</span>
            <span className="text-[15.5px] text-[var(--color-text-secondary)]">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
