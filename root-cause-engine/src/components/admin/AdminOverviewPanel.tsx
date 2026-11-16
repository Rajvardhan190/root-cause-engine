import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowRight, CreditCard, IndianRupee, RefreshCw, Users } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import {
  checkAllNow,
  fetchAdminInsights,
  fetchAdminStats,
  pruneHistory,
  rupees,
  type AdminInsights,
  type AdminStats,
} from "../../services/adminApi";
import { KpiCard, Notice, TABLE, TD, TH, timeAgo } from "./AdminUi";

function formatUptime(seconds: number): string {
  if (seconds < 90) return `${seconds} seconds`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 120) return `${minutes} minutes`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hours`;
  return `${Math.round(hours / 24)} days`;
}

function shortDay(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** Sign-ups per day for the last 14 days: one series, so one color and no legend; hover a bar for its number. */
function SignupChart({ days }: { days: AdminInsights["signupsByDay"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 170;
  const left = 30;
  const right = 6;
  const top = 12;
  const base = 140;
  const max = Math.max(1, ...days.map((d) => d.count));
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];
  const slot = (W - left - right) / days.length;
  const barW = Math.min(22, slot - 6);
  const y = (v: number) => base - (v / max) * (base - top);
  const shown = hover ?? days.length - 1;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[15.5px] text-[var(--color-text-muted)]" aria-live="polite">
        <span className="font-mono text-[var(--color-text-primary)]">{days[shown]?.count ?? 0}</span> sign-up
        {days[shown]?.count === 1 ? "" : "s"} on {days[shown] ? shortDay(days[shown].day) : "—"}
        {hover === null && " (today)"}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Sign-ups per day, last 14 days">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeWidth={1} />
            <text x={left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-text-muted)">
              {t}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const cx = left + slot * i + slot / 2;
          const h = base - y(d.count);
          const x = cx - barW / 2;
          const r = Math.min(4, h);
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              {/* Hit target wider and taller than the bar. */}
              <rect x={left + slot * i} y={top} width={slot} height={base - top} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + barW - r} Q${x + barW},${base - h} ${x + barW},${base - h + r} V${base} Z`}
                  fill="var(--color-accent)"
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
              {(days.length - 1 - i) % 2 === 0 && (
                <text
                  x={cx}
                  y={base + 18}
                  textAnchor="middle"
                  fontSize={11}
                  fill={hover === i ? "var(--color-text-primary)" : "var(--color-text-muted)"}
                >
                  {shortDay(d.day)}
                </text>
              )}
            </g>
          );
        })}
        <line x1={left} x2={W - right} y1={base} y2={base} stroke="var(--color-border-strong)" strokeWidth={1} />
      </svg>
    </div>
  );
}

function MeterRow({ label, value, total, note }: { label: string; value: number; total: number; note?: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2 text-[16px]">
        <span className="text-[var(--color-text-secondary)]">{label}</span>
        <span className="font-mono text-[var(--color-text-primary)]">
          {value.toLocaleString()} <span className="text-[var(--color-text-muted)]">{note ?? `· ${pct}%`}</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-raised)]">
        <div className="h-full rounded-full bg-[var(--color-accent)]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] py-2 text-[16.5px] last:border-b-0">
      <span className="text-[var(--color-text-muted)]">{label}</span>
      <span className="text-right font-mono text-[var(--color-text-primary)]">{children}</span>
    </div>
  );
}

/** The business and health picture: growth, plans, revenue, system, open incidents and maintenance. */
export function AdminOverviewPanel({ onOpen }: { onOpen: (tab: "users" | "payments") => void }) {
  const [insights, setInsights] = useState<AdminInsights | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(() => {
    Promise.all([fetchAdminInsights(), fetchAdminStats()])
      .then(([i, s]) => {
        setInsights(i);
        setStats(s);
        setError(null);
        setUpdatedAt(new Date());
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the overview."));
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
      load();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  }

  if (error && !insights) {
    return (
      <Panel rail="critical" className="px-4 py-6 text-center text-[19px] text-[var(--color-text-secondary)]">
        {error}
      </Panel>
    );
  }
  if (!insights || !stats) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true">
        {Array.from({ length: 4 }, (_, i) => (
          <Panel key={i} className="h-[92px] bg-[var(--color-bg-raised)]" />
        ))}
      </div>
    );
  }

  const paying = insights.plans.pro + insights.plans.enterprise;
  const heapPct = insights.heapMaxMb > 0 ? Math.round((insights.heapUsedMb / insights.heapMaxMb) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] text-[var(--color-text-muted)]">
          {updatedAt ? `Updated ${updatedAt.toLocaleTimeString()} · refreshes every 30 seconds` : ""}
        </p>
        <Button size="sm" variant="secondary" onClick={load}>
          <RefreshCw size={16} strokeWidth={1.75} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          icon={Users}
          label="Accounts"
          value={insights.users.toLocaleString()}
          sub={`+${insights.signups7d} this week · +${insights.signups30d} in 30 days`}
        />
        <KpiCard
          icon={CreditCard}
          label="Pro & Enterprise"
          value={paying}
          sub={insights.users > 0 ? `${Math.round((paying / insights.users) * 100)}% of all accounts` : "No accounts yet"}
          tone={paying > 0 ? "good" : "default"}
        />
        <KpiCard
          icon={IndianRupee}
          label="Revenue this month"
          value={rupees(insights.revenueThisMonthPaise)}
          sub={`${rupees(insights.revenueTotalPaise)} all time · ${insights.paidPayments} payment${insights.paidPayments === 1 ? "" : "s"}`}
        />
        <KpiCard
          icon={AlertTriangle}
          label="Open incidents"
          value={insights.openIncidents}
          sub={insights.openIncidents === 0 ? "Everything is up" : "Across all customers"}
          tone={insights.openIncidents > 0 ? "bad" : "good"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader>
            <PanelTitle>Sign-ups · last 14 days</PanelTitle>
            <button
              type="button"
              onClick={() => onOpen("users")}
              className="flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap text-[15px] text-[var(--color-accent)] hover:underline"
            >
              All users <ArrowRight size={15} />
            </button>
          </PanelHeader>
          <PanelBody>
            <SignupChart days={insights.signupsByDay} />
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <PanelTitle>Plans</PanelTitle>
            <button
              type="button"
              onClick={() => onOpen("payments")}
              className="flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap text-[15px] text-[var(--color-accent)] hover:underline"
            >
              Payments <ArrowRight size={15} />
            </button>
          </PanelHeader>
          <PanelBody className="flex flex-col gap-3.5">
            <MeterRow label="Free" value={insights.plans.free} total={insights.users} />
            <MeterRow label="Pro trial (7 days)" value={insights.plans.trial ?? 0} total={insights.users} />
            <MeterRow label="Pro" value={insights.plans.pro} total={insights.users} />
            <MeterRow label="Enterprise" value={insights.plans.enterprise} total={insights.users} />
            <div className="mt-1 border-t border-[var(--color-border)] pt-3">
              <MeterRow label="Two-step login on" value={insights.twoStepUsers} total={insights.users} />
            </div>
          </PanelBody>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader>
            <PanelTitle>System health</PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] py-2 text-[16.5px]">
              <span className="text-[var(--color-text-muted)]">Backend</span>
              <StatusBadge status="healthy" label="Running" />
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] py-2 text-[16.5px]">
              <span className="text-[var(--color-text-muted)]">Database</span>
              <StatusBadge
                status={stats.databaseOk ? "healthy" : "critical"}
                label={stats.databaseOk ? "Connected" : "Not reachable"}
              />
            </div>
            <div className="flex flex-col gap-1 border-b border-[var(--color-border)] py-2 text-[16.5px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--color-text-muted)]">Memory in use</span>
                <span className="font-mono text-[var(--color-text-primary)]">
                  {insights.heapUsedMb} / {insights.heapMaxMb} MB
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-raised)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${heapPct}%`,
                    background: heapPct > 85 ? "var(--color-critical)" : "var(--color-accent)",
                  }}
                />
              </div>
            </div>
            <Row label="Database size">{insights.databaseMb === null ? "—" : `${insights.databaseMb} MB`}</Row>
            <Row label="Threads">{insights.threads}</Row>
            <Row label="Up for">{formatUptime(stats.uptimeSeconds)}</Row>
            <Row label="Started">{new Date(stats.startedAt).toLocaleString()}</Row>
            <Row label="Java">{stats.javaVersion}</Row>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader>
            <PanelTitle>Platform usage</PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col">
            <Row label="Services">
              {insights.connectedServices} connected <span className="text-[var(--color-text-muted)]">of {insights.services}</span>
            </Row>
            <Row label="Projects">{stats.projects}</Row>
            <Row label="Links between parts">{stats.serviceLinks}</Row>
            <Row label="Alert channels">{insights.alertChannels}</Row>
            <Row label="Alerts sent · 24 h">{insights.alertsSent24h}</Row>
            <Row label="Health checks stored">{stats.checksStored.toLocaleString()}</Row>
            <Row label="Incidents opened so far">{stats.autoIncidents}</Row>
          </PanelBody>
        </Panel>
      </div>

      <Panel>
        <PanelHeader>
          <PanelTitle>Open incidents</PanelTitle>
          <span className="font-mono text-[15px] text-[var(--color-text-muted)]">
            {insights.openIncidents > insights.openIncidentList.length
              ? `newest ${insights.openIncidentList.length} of ${insights.openIncidents}`
              : `${insights.openIncidents} open`}
          </span>
        </PanelHeader>
        {insights.openIncidentList.length === 0 ? (
          <PanelBody>
            <p className="text-[16.5px] text-[var(--color-text-muted)]">No open incidents. Every customer service is up.</p>
          </PanelBody>
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>Incident</th>
                  <th className={TH}>Service</th>
                  <th className={TH}>Customer</th>
                  <th className={TH}>Started</th>
                </tr>
              </thead>
              <tbody>
                {insights.openIncidentList.map((i) => (
                  <tr key={i.id}>
                    <td className={`${TD} text-[var(--color-text-primary)]`}>{i.title}</td>
                    <td className={TD}>{i.serviceName}</td>
                    <td className={`${TD} font-mono text-[15px]`}>{i.owner ?? "—"}</td>
                    <td className={TD} title={new Date(i.startedAt).toLocaleString()}>
                      {timeAgo(i.startedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Maintenance</PanelTitle>
          <span className="text-[15px] text-[var(--color-text-muted)]">Written to the audit log</span>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const r = await checkAllNow();
                  return r.started ? "Running every check now. Numbers update in a few seconds." : "Could not start.";
                })
              }
            >
              Run all checks now
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                if (!window.confirm("Delete check history older than 30 days?")) return;
                void run(async () => {
                  const r = await pruneHistory();
                  return `Deleted ${r.deleted} old check${r.deleted === 1 ? "" : "s"}.`;
                });
              }}
            >
              Clean up history older than 30 days
            </Button>
          </div>
          {message && <Notice kind="info">{message}</Notice>}
        </PanelBody>
      </Panel>
    </div>
  );
}
