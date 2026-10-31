import { Activity, GitBranch, ScrollText, Search, Waypoints } from "lucide-react";
import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import { InfoTooltip } from "../ui/InfoTooltip";
import { Panel, PanelHeader, PanelBody } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { StatusDot } from "../ui/StatusDot";
import { ServiceFocusMap } from "./ServiceFocusMap";
import { SERVICE_CATEGORY_LABEL } from "../../types/service";
import type { Service } from "../../types/service";
import { EASE_OUT } from "../../lib/motion";
import {
  serviceStatusLabel,
  formatErrorRate,
  formatLatency,
  formatRelativeIncident,
  throughputLabel,
  formatUptime,
} from "../../utils/services";

interface ServiceDetailPanelProps {
  service: Service | null;
  /** All services, keyed by id — lets the focus map and activity feed
   *  resolve dependency edges (which only carry ids) into names/status. */
  serviceById?: Map<string, Service>;
  /** Re-centers the page on a different service, e.g. from a dependency chip. */
  onSelectService?: (id: string) => void;
}

const feedContainer: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
};

const feedItem: Variants = {
  hidden: { opacity: 0, y: -6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } },
};

interface StatProps {
  label: string;
  value: string;
  /** Plain-language explanation of what this metric means, shown via an
   *  info icon next to the label — keeps the real technical term
   *  (DESIGN.md/APM convention) while still being learnable at a glance. */
  help?: string;
}

function Stat({ label, value, help }: StatProps) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3">
      <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
        {help ? <InfoTooltip text={help}>{label}</InfoTooltip> : label}
      </span>
      <span className="font-mono text-[24px] font-semibold text-[var(--color-text-primary)]">
        {value}
      </span>
    </div>
  );
}

/**
 * Detail view for the currently selected service: identity + description,
 * a stat grid (uptime/latency/error rate/throughput), and its recent
 * telemetry events. Renders an empty state when nothing is selected yet.
 */
export function ServiceDetailPanel({ service, serviceById, onSelectService }: ServiceDetailPanelProps) {
  const navigate = useNavigate();

  if (!service) {
    return (
      <Panel className="flex h-full min-h-[240px] items-center justify-center">
        <p className="text-[19px] text-[var(--color-text-muted)]">
          Select a service to inspect its details.
        </p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {serviceById && onSelectService && (
        <ServiceFocusMap service={service} serviceById={serviceById} onSelectService={onSelectService} />
      )}

      <Panel rail={service.status} className="flex h-full flex-col">
        <PanelHeader className="flex-col items-start gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[21px] font-medium text-[var(--color-text-primary)]">
                {service.name}
              </h2>
              <span className="rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
                {SERVICE_CATEGORY_LABEL[service.category]}
              </span>
            </div>
            <p className="mt-0.5 text-[19px] text-[var(--color-text-secondary)]">
              {service.description}
            </p>
          </div>
          <StatusBadge
            status={service.monitored ? service.status : "unknown"}
            label={serviceStatusLabel(service)}
          />
        </PanelHeader>

        {!service.monitored && (
          <p className="border-b border-[var(--color-border)] px-4 py-3 text-[18px] text-[var(--color-text-muted)]">
            Nothing is connected to this service yet, so there are no numbers to show. Use the Monitoring and
            Connect your app sections below.
          </p>
        )}

        <div
          className={
            service.monitored
              ? "grid grid-cols-2 divide-x divide-y divide-[var(--color-border)] border-b border-[var(--color-border)] sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0"
              : "hidden"
          }
        >
          <Stat
            label="Uptime (30d)"
            value={formatUptime(service.uptimePct30d)}
            help="How often this service has been available over the last 30 days. Higher is better."
          />
          <Stat
            label="Avg latency"
            value={formatLatency(service.latencyMs)}
            help="How long it takes this service to respond, on average. Lower is better."
          />
          <Stat
            label="P95 latency"
            value={formatLatency(service.latencyP95Ms)}
            help="95% of requests respond faster than this. It shows the slow end of responses, not just the typical case."
          />
          <Stat
            label="Error rate"
            value={formatErrorRate(service.errorRatePct)}
            help="The share of requests that failed. Lower is better."
          />
          <Stat
            label="Throughput"
            value={throughputLabel(service)}
            help="How many requests this service is handling per second. Only available for apps connected with an API key."
          />
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] px-4 py-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(`/dependencies?service=${service.id}`)}
          >
            <Waypoints size={20} strokeWidth={1.75} />
            Dependencies
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate(`/metrics?service=${service.id}`)}>
            <Activity size={20} strokeWidth={1.75} />
            Metrics
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate(`/logs?service=${service.id}`)}>
            <ScrollText size={20} strokeWidth={1.75} />
            Logs
          </Button>
          <Button size="sm" variant="secondary" onClick={() => navigate(`/traces?service=${service.id}`)}>
            <GitBranch size={20} strokeWidth={1.75} />
            Traces
          </Button>
          {service.monitored && service.status !== "healthy" && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => navigate(`/root-cause?service=${service.id}`)}
            >
              <Search size={20} strokeWidth={1.75} />
              Investigate
            </Button>
          )}
        </div>

        <PanelBody className="flex flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
              Recent activity
            </h3>
            {service.monitored && (
              <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                Last incident: {formatRelativeIncident(service.lastIncidentAt)}
              </span>
            )}
          </div>

          {service.recentActivity.length === 0 ? (
            <p className="text-[19px] text-[var(--color-text-muted)]">No recent signals.</p>
          ) : (
            <motion.ul
              key={service.id}
              variants={feedContainer}
              initial="hidden"
              animate="visible"
              className="flex flex-col"
            >
              {service.recentActivity.map((event) => (
                <motion.li
                  key={event.id}
                  variants={feedItem}
                  className="flex items-start gap-3 border-t border-[var(--color-border)] py-2 first:border-t-0"
                >
                  <StatusDot status={event.severity} className="mt-1.5" pulse={event.severity === "critical"} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                        {event.timestamp}
                      </span>
                      <span className="font-mono text-[16px] uppercase tracking-wide text-[var(--color-text-muted)]">
                        {event.type}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[19px] text-[var(--color-text-secondary)]">
                      {event.description}
                    </p>
                  </div>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
