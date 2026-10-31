import { useEffect, useState } from "react";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import type { CheckResult, Service } from "../../types/service";
import { fetchServiceChecks } from "../../services/servicesApi";
import { formatLatency } from "../../utils/services";

const CHECKS_SHOWN = 120;
const W = 600;
const H = 120;

/**
 * Response time over the last checks as a line, with failed checks marked in
 * red, and a strip of up/down bars underneath like a status page. All from
 * the real check history stored by the backend.
 */
export function ServiceHistoryChart({ service }: { service: Service }) {
  const [checks, setChecks] = useState<CheckResult[]>([]);

  useEffect(() => {
    if (!service.monitored) return;
    let cancelled = false;
    fetchServiceChecks(service.id, CHECKS_SHOWN)
      .then((list) => {
        if (!cancelled) setChecks([...list].reverse()); // oldest first
      })
      .catch(() => {
        // Secondary data; keep what we have.
      });
    return () => {
      cancelled = true;
    };
  }, [service.id, service.monitored, service.lastCheckedAt]);

  if (!service.monitored) return null;

  const upLatencies = checks.filter((c) => c.up).map((c) => c.latencyMs);
  const maxLatency = Math.max(1, ...upLatencies);
  const n = checks.length;
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (ms: number) => H - 12 - (ms / maxLatency) * (H - 28);

  // Break the line wherever a check failed, so a gap shows the outage.
  const segments: string[] = [];
  let current: string[] = [];
  checks.forEach((c, i) => {
    if (c.up) {
      current.push(`${x(i)},${y(c.latencyMs)}`);
    } else if (current.length > 0) {
      segments.push(current.join(" "));
      current = [];
    }
  });
  if (current.length > 0) segments.push(current.join(" "));

  const avg = upLatencies.length ? Math.round(upLatencies.reduce((a, b) => a + b, 0) / upLatencies.length) : 0;
  const min = upLatencies.length ? Math.min(...upLatencies) : 0;
  const failed = checks.filter((c) => !c.up).length;

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Response time</PanelTitle>
        <span className="font-mono text-[15.5px] text-[var(--color-text-muted)]">last {n} checks</span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        {n < 2 ? (
          <p className="text-[17px] text-[var(--color-text-muted)]">
            Not enough history yet. The graph appears after a few checks.
          </p>
        ) : (
          <>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-32 w-full" role="img" aria-label="Response time graph">
              <line x1={0} y1={H - 12} x2={W} y2={H - 12} stroke="var(--color-border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
              {segments.map((points, i) =>
                points.includes(" ") ? (
                  <polyline
                    key={i}
                    points={points}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth={2}
                    vectorEffect="non-scaling-stroke"
                  />
                ) : (
                  <circle key={i} cx={Number(points.split(",")[0])} cy={Number(points.split(",")[1])} r={2} fill="var(--color-accent)" />
                ),
              )}
              {checks.map((c, i) =>
                c.up ? null : (
                  <line
                    key={`d${i}`}
                    x1={x(i)}
                    y1={4}
                    x2={x(i)}
                    y2={H - 12}
                    stroke="var(--color-critical)"
                    strokeWidth={2}
                    opacity={0.55}
                    vectorEffect="non-scaling-stroke"
                  />
                ),
              )}
            </svg>

            <div className="flex h-5 w-full gap-px" aria-label="Up and down checks">
              {checks.map((c, i) => (
                <span
                  key={i}
                  title={`${new Date(c.checkedAt).toLocaleString()} · ${c.up ? "Up" : "Down"} · ${formatLatency(c.latencyMs)}`}
                  className="h-full flex-1 rounded-[1px]"
                  style={{ backgroundColor: c.up ? "var(--color-healthy)" : "var(--color-critical)" }}
                />
              ))}
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[15.5px] text-[var(--color-text-secondary)]">
              <span>Average {formatLatency(avg)}</span>
              <span>Fastest {formatLatency(min)}</span>
              <span>Slowest {formatLatency(maxLatency)}</span>
              <span className={failed > 0 ? "text-[var(--color-critical-strong)]" : undefined}>
                {failed} failed
              </span>
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
