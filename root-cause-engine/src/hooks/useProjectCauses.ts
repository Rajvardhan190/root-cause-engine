import { useEffect, useState } from "react";
import { fetchServiceDiagnosis } from "../services/diagnosisApi";
import type { Service } from "../types/service";

export interface ProjectCause {
  /** For example "Likely cause: Database". */
  headline: string;
  /** The service ids named as the likely cause. */
  causeIds: string[];
  confidence: "high" | "medium" | "low" | null;
}

/**
 * For every project that currently has a failing part, asks the backend what
 * the likely cause is, so the project card can point at it. Refreshes while
 * something is failing; projects with nothing failing are not asked about.
 */
export function useProjectCauses(services: Service[]): Map<string, ProjectCause> {
  const [causes, setCauses] = useState<Map<string, ProjectCause>>(new Map());

  // One failing part per project is enough: the analysis covers the whole failing chain.
  const failing = new Map<string, string>();
  for (const s of services) {
    if (s.project && s.monitored && s.status === "critical" && !failing.has(s.project)) {
      failing.set(s.project, s.id);
    }
  }
  const key = [...failing.entries()].map(([project, id]) => `${project}:${id}`).join("|");

  useEffect(() => {
    if (key === "") {
      setCauses((prev) => (prev.size === 0 ? prev : new Map()));
      return;
    }
    let cancelled = false;

    function load() {
      const entries = key.split("|").map((item) => {
        const at = item.lastIndexOf(":");
        return [item.slice(0, at), item.slice(at + 1)] as const;
      });
      void Promise.all(
        entries.map(async ([project, serviceId]) => {
          try {
            const d = await fetchServiceDiagnosis(serviceId);
            if (!d || (d.state !== "found" && d.state !== "limited")) return null;
            return [
              project,
              {
                headline: d.headline,
                causeIds: d.causes.map((c) => c.serviceId),
                confidence: d.causes[0]?.confidence ?? null,
              } satisfies ProjectCause,
            ] as const;
          } catch {
            return null;
          }
        }),
      ).then((results) => {
        if (cancelled) return;
        setCauses(new Map(results.filter((r): r is NonNullable<typeof r> => r !== null)));
      });
    }

    load();
    const timer = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [key]);

  return causes;
}
