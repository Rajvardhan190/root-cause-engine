import { useEffect, useState } from "react";
import { fetchInvestigation, fetchRelatedSignals } from "../services/rootCauseApi";
import type { Investigation } from "../types/investigation";
import type { Signal } from "../types/overview";

interface UseInvestigationResult {
  investigation: Investigation | null;
  relatedSignals: Signal[];
  loading: boolean;
  error: string | null;
}

/** Loads the (mock) investigation + its related signals for a given incident id. */
export function useInvestigation(incidentId: string | null): UseInvestigationResult {
  const [investigation, setInvestigation] = useState<Investigation | null>(null);
  const [relatedSignals, setRelatedSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!incidentId) {
      // oxlint-disable-next-line react/set-state-in-effect
      setInvestigation(null);
      // oxlint-disable-next-line react/set-state-in-effect
      setRelatedSignals([]);
      // oxlint-disable-next-line react/set-state-in-effect
      setLoading(false);
      return;
    }

    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);

    fetchInvestigation(incidentId)
      .then(async (data) => {
        if (cancelled) return;
        setInvestigation(data);
        const signals = await fetchRelatedSignals(data.relatedSignalIds);
        if (!cancelled) setRelatedSignals(signals);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load investigation");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [incidentId]);

  return { investigation, relatedSignals, loading, error };
}
