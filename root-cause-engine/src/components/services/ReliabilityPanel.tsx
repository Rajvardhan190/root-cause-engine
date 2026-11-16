import { useState } from "react";
import { ShieldCheck, Target } from "lucide-react";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import type { Service } from "../../types/service";
import { updateService } from "../../services/servicesApi";

interface ReliabilityPanelProps {
  service: Service;
  onChanged: () => void;
}

const GOALS = [0, 99, 99.5, 99.9, 99.95, 99.99];
const MINUTES_IN_30_DAYS = 30 * 24 * 60;

/** "43 min", "7 h 12 min", "2 days 3 h". */
export function formatMinutes(total: number): string {
  const m = Math.max(0, Math.round(total));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} h${m % 60 ? ` ${m % 60} min` : ""}`;
  const d = Math.floor(h / 24);
  return `${d} days${h % 24 ? ` ${h % 24} h` : ""}`;
}

/**
 * The downtime budget: with a goal of 99.9% over 30 days, about 43 minutes of
 * downtime are allowed. Shows how much of that the real 30-day uptime has used.
 */
export function errorBudget(uptimePct: number, goalPct: number) {
  const allowed = ((100 - goalPct) / 100) * MINUTES_IN_30_DAYS;
  const used = ((100 - uptimePct) / 100) * MINUTES_IN_30_DAYS;
  const leftPct = allowed > 0 ? Math.max(0, Math.min(100, ((allowed - used) / allowed) * 100)) : 0;
  return { allowed, used, left: Math.max(0, allowed - used), leftPct, met: uptimePct >= goalPct };
}

function certificateState(expiresAt: string) {
  const days = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 86_400_000);
  if (days < 0) return { days, tone: "critical" as const, text: "Expired. Visitors see a security warning." };
  if (days <= 14) return { days, tone: "warning" as const, text: `Expires in ${days} ${days === 1 ? "day" : "days"}. Renew it soon.` };
  return { days, tone: "healthy" as const, text: `Valid for ${days} more days.` };
}

const TONE: Record<"healthy" | "warning" | "critical", string> = {
  healthy: "var(--color-healthy-strong)",
  warning: "var(--color-warning-strong, #f5a524)",
  critical: "var(--color-critical-strong)",
};

/**
 * Two reliability numbers a site owner cares about: the security certificate
 * (an expired one takes the whole site down for every visitor) and an uptime
 * goal with its downtime budget. Only shown for connected services.
 */
export function ReliabilityPanel({ service, onChanged }: ReliabilityPanelProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!service.monitored) return null;

  const goal = service.uptimeTarget ?? null;
  const budget = goal != null ? errorBudget(service.uptimePct30d, goal) : null;
  const cert = service.certExpiresAt ? certificateState(service.certExpiresAt) : null;
  const isHttps = (service.healthCheckUrl ?? "").startsWith("https://");

  async function setGoal(value: number) {
    setSaving(true);
    setError(null);
    try {
      await updateService(service.id, { uptimeTarget: value });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the goal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Reliability</PanelTitle>
      </PanelHeader>
      <PanelBody className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="flex flex-col gap-2" aria-label="Uptime goal">
          <h3 className="flex items-center gap-2 text-[15.5px] font-medium text-[var(--color-text-primary)]">
            <Target size={19} strokeWidth={1.75} /> Uptime goal
          </h3>
          <label className="flex items-center gap-2 text-[14.5px] text-[var(--color-text-secondary)]">
            Aim for
            <select
              className="rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 py-1 text-[14.5px] text-[var(--color-text-primary)]"
              value={goal ?? 0}
              disabled={saving}
              onChange={(e) => void setGoal(Number(e.target.value))}
            >
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {g === 0 ? "No goal" : `${g}%`}
                </option>
              ))}
            </select>
            over 30 days
          </label>
          {budget && goal != null ? (
            <>
              <p className="text-[14.5px] text-[var(--color-text-secondary)]">
                Now <strong className="text-[var(--color-text-primary)]">{service.uptimePct30d.toFixed(2)}%</strong>
                {budget.met ? ": on target." : ": below the goal."} Allowed downtime:{" "}
                {formatMinutes(budget.allowed)}; used {formatMinutes(budget.used)}.
              </p>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-[var(--color-bg-raised)]"
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(budget.leftPct)}
                aria-label="Downtime budget left"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${budget.leftPct}%`,
                    background:
                      budget.leftPct > 50 ? TONE.healthy : budget.leftPct > 0 ? TONE.warning : TONE.critical,
                  }}
                />
              </div>
              <p className="font-mono text-[14px] text-[var(--color-text-muted)]">
                {budget.leftPct > 0
                  ? `${Math.round(budget.leftPct)}% of the downtime budget left (${formatMinutes(budget.left)})`
                  : "Downtime budget used up for this 30-day window."}
              </p>
            </>
          ) : (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">
              Pick a goal to see how much downtime you can still afford this month.
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2" aria-label="Security certificate">
          <h3 className="flex items-center gap-2 text-[15.5px] font-medium text-[var(--color-text-primary)]">
            <ShieldCheck size={19} strokeWidth={1.75} /> Security certificate
          </h3>
          {cert && service.certExpiresAt ? (
            <>
              <p className="text-[14.5px]" style={{ color: TONE[cert.tone] }}>
                {cert.text}
              </p>
              <p className="text-[14.5px] text-[var(--color-text-secondary)]">
                Expires {new Date(service.certExpiresAt).toLocaleDateString()}
                {service.certIssuer ? ` · issued by ${service.certIssuer}` : ""}
              </p>
              <p className="text-[14px] text-[var(--color-text-muted)]">
                You get an alert 14 days and 3 days before it runs out.
              </p>
            </>
          ) : (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">
              {isHttps
                ? "Read on the next successful check."
                : "Only https:// websites have a certificate to watch."}
            </p>
          )}
        </section>
        {error && <p className="text-[14.5px] text-[var(--color-critical-strong)] md:col-span-2">{error}</p>}
      </PanelBody>
    </Panel>
  );
}
