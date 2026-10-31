import { useEffect, useState } from "react";
import { Pause, Pencil, Play, Radar } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";
import type { CheckResult, MonitorCheckType, Service } from "../../types/service";
import {
  checkServiceNow,
  fetchServiceChecks,
  pauseService,
  resumeService,
  updateService,
} from "../../services/servicesApi";
import { formatLatency } from "../../utils/services";

interface MonitorPanelProps {
  service: Service;
  /** Called after any change so the page re-fetches the service list. */
  onChanged: () => void;
}

const INPUT_CLASS =
  "w-full rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[19px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none";

const HISTORY_SHOWN = 30;

/** The check intervals the backend accepts, in seconds. */
const INTERVALS = [15, 30, 60, 300, 600, 1800];

function intervalLabel(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = seconds / 60;
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Monitoring controls + history for the selected service:
 *  - Check now / Pause / Resume / Edit (target, type, name).
 *  - A feed of the most recent real checks, with "Went down" / "Recovered"
 *    markers where the result changed.
 * A service with no target yet is demo data; "Set up monitoring" gives it a
 * real URL or port, after which the backend checks it every 15 seconds.
 * Render with `key={service.id}` so the form resets when the selection changes.
 */
export function MonitorPanel({ service, onChanged }: MonitorPanelProps) {
  const [history, setHistory] = useState<CheckResult[]>([]);
  const [busy, setBusy] = useState<"check" | "toggle" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(service.name);
  const [target, setTarget] = useState(service.healthCheckUrl ?? "");
  const [type, setType] = useState<MonitorCheckType>(service.checkType ?? "HTTP");
  const [intervalSecs, setIntervalSecs] = useState<number>(service.checkIntervalSeconds ?? 15);
  const [expected, setExpected] = useState<string>(service.expectedStatus ? String(service.expectedStatus) : "");
  const [keyword, setKeyword] = useState<string>(service.keyword ?? "");

  // Reload the feed whenever the backend records a new check for this service.
  useEffect(() => {
    if (!service.monitored) return;
    let cancelled = false;
    fetchServiceChecks(service.id, HISTORY_SHOWN)
      .then((data) => {
        if (!cancelled) setHistory(data);
      })
      .catch(() => {
        // The feed is secondary; a failed load just leaves the previous list.
      });
    return () => {
      cancelled = true;
    };
  }, [service.id, service.monitored, service.lastCheckedAt]);

  async function run(kind: "check" | "toggle" | "save", action: () => Promise<unknown>) {
    setError(null);
    setBusy(kind);
    try {
      await action();
      onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  // "Pull" = we check an address ourselves. A connected app with no address
  // reports by itself ("push"), so there is nothing to check, pause or edit
  // beyond its name.
  const isPull = Boolean(service.healthCheckUrl);
  const pushOnly = !isPull && Boolean(service.pushEnabled);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run("save", () =>
      updateService(
        service.id,
        pushOnly
          ? { name: name.trim() }
          : {
              name: name.trim(),
              url: target.trim(),
              checkType: type,
              checkIntervalSeconds: intervalSecs,
              // 0 and an empty keyword clear the rules (and are the only values a port check accepts).
              expectedStatus: type === "HTTP" && expected.trim() !== "" ? Number(expected) : 0,
              keyword: type === "HTTP" ? keyword.trim() : "",
            },
      ),
    );
    if (ok) setEditing(false);
  }

  const placeholder = type === "TCP" ? "localhost:5432" : "example.com";
  const visible = history.slice(0, HISTORY_SHOWN);

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Monitoring</PanelTitle>
        <span className="font-mono text-[16px] text-[var(--color-text-muted)]">
          {isPull
            ? service.paused
              ? "paused"
              : `real checks every ${intervalLabel(service.checkIntervalSeconds ?? 15)}`
            : service.pushEnabled
              ? "reported by your app"
              : "not connected"}
        </span>
      </PanelHeader>

      <PanelBody className="flex flex-col gap-4">
        {pushOnly ? (
          <p className="font-mono text-[16px] text-[var(--color-text-muted)]">
            Last report: {service.lastCheckedAt ? formatDateTime(service.lastCheckedAt) : "none yet"}
          </p>
        ) : isPull ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[17px] text-[var(--color-text-secondary)]">
            <span className="min-w-0 truncate">
              <span className="label-caps mr-2 text-[var(--color-text-muted)]">{service.checkType ?? "HTTP"}</span>
              {service.healthCheckUrl}
            </span>
            <span className="font-mono text-[16px] text-[var(--color-text-muted)]">
              Last check: {service.lastCheckedAt ? formatDateTime(service.lastCheckedAt) : "never"}
            </span>
            {(service.expectedStatus || service.keyword) && (
              <span className="font-mono text-[15.5px] text-[var(--color-text-muted)]">
                Up means:
                {service.expectedStatus ? ` status ${service.expectedStatus}` : ""}
                {service.expectedStatus && service.keyword ? " and" : ""}
                {service.keyword ? ` page contains "${service.keyword}"` : ""}
              </span>
            )}
          </div>
        ) : (
          <p className="text-[17px] text-[var(--color-text-secondary)]">
            {service.name} isn&rsquo;t connected to anything yet. Give it a website address or a host:port and the
            backend starts measuring it for real. Or connect your own app in the next section.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {isPull && (
            <>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy !== null || service.paused}
                onClick={() => void run("check", () => checkServiceNow(service.id))}
              >
                <Radar size={20} strokeWidth={1.75} />
                {busy === "check" ? "Checking…" : "Check now"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy !== null}
                onClick={() =>
                  void run("toggle", () => (service.paused ? resumeService(service.id) : pauseService(service.id)))
                }
              >
                {service.paused ? <Play size={20} strokeWidth={1.75} /> : <Pause size={20} strokeWidth={1.75} />}
                {service.paused ? "Resume" : "Pause"}
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant={service.monitored ? "secondary" : "primary"}
            onClick={() => setEditing((v) => !v)}
          >
            <Pencil size={20} strokeWidth={1.75} />
            {pushOnly ? "Rename" : isPull ? "Edit" : "Set up monitoring"}
          </Button>
        </div>

        {editing && (
          <form onSubmit={handleSave} className="flex flex-col gap-3 rounded-sm border border-[var(--color-border)] p-3">
            <label className="flex flex-col gap-1">
              <span className="label-caps text-[var(--color-text-muted)]">Name</span>
              <input className={INPUT_CLASS} value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <div className={pushOnly ? "hidden" : "flex flex-col gap-3 sm:flex-row"}>
              <label className="flex flex-col gap-1 sm:w-40">
                <span className="label-caps text-[var(--color-text-muted)]">Check type</span>
                <select
                  className={INPUT_CLASS}
                  value={type}
                  onChange={(e) => setType(e.target.value as MonitorCheckType)}
                >
                  <option value="HTTP">Website (HTTP)</option>
                  <option value="TCP">Port (TCP)</option>
                </select>
              </label>
              <label className="flex flex-1 flex-col gap-1">
                <span className="label-caps text-[var(--color-text-muted)]">
                  {type === "TCP" ? "Host and port" : "Website URL"}
                </span>
                <input
                  className={INPUT_CLASS}
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder={placeholder}
                />
              </label>
            </div>
            {!pushOnly && (
              <div className="flex flex-col gap-3 sm:flex-row">
                <label className="flex flex-col gap-1 sm:w-48">
                  <span className="label-caps text-[var(--color-text-muted)]">Check every</span>
                  <select
                    className={INPUT_CLASS}
                    value={intervalSecs}
                    onChange={(e) => setIntervalSecs(Number(e.target.value))}
                  >
                    {INTERVALS.map((s) => (
                      <option key={s} value={s}>
                        {intervalLabel(s)}
                      </option>
                    ))}
                  </select>
                </label>
                {type === "HTTP" && (
                  <>
                    <label className="flex flex-col gap-1 sm:w-44">
                      <span className="label-caps text-[var(--color-text-muted)]">Status that means up</span>
                      <input
                        className={INPUT_CLASS}
                        value={expected}
                        onChange={(e) => setExpected(e.target.value.replace(/\D/g, "").slice(0, 3))}
                        inputMode="numeric"
                        placeholder="any 2xx / 3xx"
                      />
                    </label>
                    <label className="flex flex-1 flex-col gap-1">
                      <span className="label-caps text-[var(--color-text-muted)]">Page must contain (optional)</span>
                      <input
                        className={INPUT_CLASS}
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="for example: Add to cart"
                        maxLength={200}
                      />
                    </label>
                  </>
                )}
              </div>
            )}
            {!pushOnly && (
              <p className="text-[15px] text-[var(--color-text-muted)]">
                Changing the address or check type starts a fresh history for this service.
                {service.builtin && " Clear the address to disconnect it."}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="submit" size="sm" variant="primary" disabled={busy !== null}>
                {busy === "save" ? "Saving…" : "Save"}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}

        {error && (
          <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[17px] text-[var(--color-critical-strong)]">
            {error}
          </p>
        )}

        {service.monitored && (
          <div className="flex flex-col gap-1">
            <h3 className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
              Check history
            </h3>
            {visible.length === 0 ? (
              <p className="text-[17px] text-[var(--color-text-muted)]">No checks recorded yet.</p>
            ) : (
              <ul className="flex flex-col">
                {visible.map((check, i) => {
                  const older = visible[i + 1];
                  const change =
                    older === undefined ? null : check.up === older.up ? null : check.up ? "Recovered" : "Went down";
                  return (
                    <li
                      key={check.checkedAt}
                      className="flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] py-1.5 first:border-t-0"
                    >
                      <StatusDot status={check.up ? "healthy" : "critical"} />
                      <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                        {formatDateTime(check.checkedAt)}
                      </span>
                      <span className="text-[17px] text-[var(--color-text-secondary)]">
                        {check.up ? "Up" : "Down"} · {formatLatency(check.latencyMs)}
                      </span>
                      {change && (
                        <span
                          className={
                            check.up
                              ? "rounded-xs border border-[var(--color-healthy)] px-1.5 py-0.5 label-caps text-[var(--color-healthy-strong)]"
                              : "rounded-xs border border-[var(--color-critical)] px-1.5 py-0.5 label-caps text-[var(--color-critical-strong)]"
                          }
                        >
                          {change}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}
