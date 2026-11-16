import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { StatusBadge } from "../ui/StatusBadge";
import type { Service } from "../../types/service";
import { serviceStatusLabel } from "../../utils/services";
import { cn } from "../../utils/cn";

interface SimpleServiceListProps {
  services: Service[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/**
 * Beginner-friendly stand-in for ServiceCardGrid: one row per service,
 * name + plain status badge + the service's own one-line description —
 * no latency bars, error-rate bars, or sparklines. Those live in the
 * "Detailed" view (ServiceCardGrid) once someone's ready for them; this
 * is the first thing a new visitor sees on the Services page.
 */
export function SimpleServiceList({ services, selectedId, onSelect }: SimpleServiceListProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter((service) => service.name.toLowerCase().includes(q));
  }, [services, query]);

  return (
    <div className="flex flex-col gap-3">
      <label className="flex w-full max-w-sm items-center gap-2 rounded-md border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-accent)] px-2.5 py-1.5">
        <Search size={20} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search services..."
          className="w-full bg-transparent text-[19px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
        />
      </label>

      {filtered.length === 0 ? (
        <p className="px-2 py-6 text-center text-[19px] text-[var(--color-text-muted)]">
          No services match &ldquo;{query}&rdquo;
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-md border border-[var(--color-border)]">
          {filtered.map((service) => {
            const isSelected = service.id === selectedId;
            return (
              <li key={service.id}>
                <button
                  type="button"
                  onClick={() => onSelect(service.id)}
                  aria-current={isSelected}
                  className={cn(
                    "status-rail flex w-full flex-col gap-1 border-t border-[var(--color-border)] px-4 py-3 text-left transition-colors first:border-t-0",
                    isSelected ? "bg-[var(--color-accent-muted)]" : "hover:bg-[var(--color-bg-raised)]",
                  )}
                  style={{ ["--rail-color" as string]: `var(--color-${service.status})` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[19.5px] font-medium text-[var(--color-text-primary)]">
                      {service.name}
                      {service.paused && (
                        <span className="rounded-xs border border-[var(--color-warning)] px-1.5 py-0.5 label-caps text-[var(--color-warning-strong)]">
                          Paused
                        </span>
                      )}
                    </span>
                    <StatusBadge
                      status={service.monitored ? service.status : "unknown"}
                      label={serviceStatusLabel(service)}
                      pulse={service.monitored && service.status === "critical"}
                    />
                  </div>
                  <span className="text-[17px] text-[var(--color-text-secondary)]">{service.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
