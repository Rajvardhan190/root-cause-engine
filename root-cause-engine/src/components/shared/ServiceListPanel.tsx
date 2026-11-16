import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Panel, PanelHeader, PanelBody, PanelTitle } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { SERVICE_CATEGORY_LABEL } from "../../types/service";
import type { Service } from "../../types/service";
import { SERVICE_STATUS_LABEL, formatLatency } from "../../utils/services";
import { cn } from "../../utils/cn";

interface ServiceListPanelProps {
  services: Service[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/**
 * Compact selectable inventory list, used as the service picker beside a
 * detail view (Dependencies page) where a card grid wouldn't fit a narrow
 * column. The full card-grid treatment lives in
 * components/services/ServiceCardGrid.tsx for the Services page itself.
 */
export function ServiceListPanel({ services, selectedId, onSelect }: ServiceListPanelProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (service) =>
        service.name.toLowerCase().includes(q) ||
        SERVICE_CATEGORY_LABEL[service.category].toLowerCase().includes(q),
    );
  }, [services, query]);

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader>
        <PanelTitle>Services</PanelTitle>
        <span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">
          {services.length} total
        </span>
      </PanelHeader>

      <div className="border-b border-[var(--color-border)] p-2">
        <label className="flex items-center gap-2 rounded-md border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-accent)] px-2.5 py-1.5">
          <Search size={20} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter services..."
            className="w-full bg-transparent text-[19px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
          />
        </label>
      </div>

      <PanelBody className="p-0">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-center text-[19px] text-[var(--color-text-muted)]">
            No services match &ldquo;{query}&rdquo;
          </p>
        ) : (
          <ul className="flex flex-col">
            {filtered.map((service) => {
              const isSelected = service.id === selectedId;
              return (
                <li key={service.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(service.id)}
                    aria-current={isSelected}
                    className={cn(
                      "status-rail flex w-full flex-col gap-1 border-t border-[var(--color-border)] px-4 py-2.5 text-left transition-colors first:border-t-0",
                      isSelected ? "bg-[var(--color-accent-muted)]" : "hover:bg-[var(--color-bg-raised)]",
                    )}
                    style={{ ["--rail-color" as string]: `var(--color-${service.status})` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[19.5px] font-medium text-[var(--color-text-primary)]">
                        {service.name}
                      </span>
                      <StatusBadge status={service.status} label={SERVICE_STATUS_LABEL[service.status]} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 data-mono text-[16.5px] text-[var(--color-text-muted)]">
                      <span>{SERVICE_CATEGORY_LABEL[service.category]}</span>
                      <span>{formatLatency(service.latencyMs)}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
