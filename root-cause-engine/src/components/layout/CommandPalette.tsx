import { AnimatePresence, motion } from "framer-motion";
import { Gauge, Search, Siren } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SPRING_SNAPPY } from "../../lib/motion";
import { StatusDot } from "../ui/StatusDot";
import type { Incident } from "../../types/overview";
import type { Service } from "../../types/service";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  services: Service[];
  incidents: Incident[];
}

interface Result {
  key: string;
  label: string;
  sublabel: string;
  icon: typeof Gauge;
  status: Service["status"];
  onSelect: () => void;
}

/**
 * Global quick-search: jump straight to a service or an incident by name
 * without hunting through the sidebar. Opens from the Topbar's search
 * button or the "/" keyboard shortcut, closes on Escape or an outside
 * click. This is what the search icon in the Topbar actually does now —
 * it used to be a decorative button.
 */
export function CommandPalette({ open, onClose, services, incidents }: CommandPaletteProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      // oxlint-disable-next-line react/set-state-in-effect
      setQuery("");
      // oxlint-disable-next-line react/set-state-in-effect
      setActiveIndex(0);
      // Focus after the modal mounts.
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();

    const serviceResults: Result[] = services
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.id.includes(q))
      .slice(0, 6)
      .map((s) => ({
        key: `service-${s.id}`,
        label: s.name,
        sublabel: "Service",
        icon: Gauge,
        status: s.status,
        onSelect: () => navigate(`/services?service=${s.id}`),
      }));

    const incidentResults: Result[] = incidents
      .filter(
        (i) =>
          !q ||
          i.title.toLowerCase().includes(q) ||
          i.id.toLowerCase().includes(q) ||
          i.serviceName.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((i) => ({
        key: `incident-${i.id}`,
        label: i.title,
        sublabel: `${i.id} · ${i.serviceName}`,
        icon: Siren,
        status: i.severity,
        onSelect: () => navigate(`/incidents/${i.id}`),
      }));

    return [...serviceResults, ...incidentResults];
  }, [query, services, incidents, navigate]);

  // Clamp instead of resetting via an effect: the result list shrinks as
  // the query changes, so the previously-active index can point past the
  // end of the new list.
  const safeActiveIndex = Math.min(activeIndex, Math.max(results.length - 1, 0));

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex(Math.min(safeActiveIndex + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(Math.max(safeActiveIndex - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const result = results[safeActiveIndex];
      if (result) {
        result.onSelect();
        onClose();
      }
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[15vh]"
          onClick={onClose}
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[60vh] w-full max-w-lg flex-col overflow-hidden rounded-md border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] shadow-2xl"
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={SPRING_SNAPPY}
          >
            <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-3 py-2.5">
          <Search size={22} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Jump to a service or incident..."
            aria-label="Search services and incidents"
            className="w-full bg-transparent text-[19.5px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
          />
          <kbd className="shrink-0 rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[15px] text-[var(--color-text-muted)]">
            Esc
          </kbd>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {results.length === 0 ? (
            <p className="px-4 py-6 text-center text-[19px] text-[var(--color-text-muted)]">
              No services or incidents match &ldquo;{query}&rdquo;
            </p>
          ) : (
            results.map((result, index) => (
              <button
                key={result.key}
                type="button"
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => {
                  result.onSelect();
                  onClose();
                }}
                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                  index === safeActiveIndex
                    ? "bg-[var(--color-accent-muted)]"
                    : "hover:bg-[var(--color-bg-raised)]"
                }`}
              >
                <StatusDot status={result.status} />
                <result.icon size={21} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
                <span className="min-w-0 flex-1 truncate text-[19.5px] text-[var(--color-text-primary)]">
                  {result.label}
                </span>
                <span className="shrink-0 font-mono text-[16.5px] text-[var(--color-text-muted)]">
                  {result.sublabel}
                </span>
              </button>
            ))
          )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
