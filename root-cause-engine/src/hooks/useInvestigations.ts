import { useEffect, useState } from "react";
import { fetchAllInvestigations } from "../services/rootCauseApi";
import type { Investigation } from "../types/investigation";

interface UseInvestigationsResult {
  investigations: Investigation[];
  loading: boolean;
  error: string | null;
}

/** Loads every investigation that exists, for system-wide statistics (Admin Dashboard). */
export function useInvestigations(): UseInvestigationsResult {
  const [investigations, setInvestigations] = useState<Investigation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);

    fetchAllInvestigations()
      .then((data) => {
        if (!cancelled) setInvestigations(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load investigations");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { investigations, loading, error };
}
