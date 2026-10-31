import { useEffect, useState } from "react";
import { fetchIncidentById } from "../services/incidentsApi";
import type { Incident } from "../types/overview";

interface UseIncidentResult {
  incident: Incident | null;
  loading: boolean;
  error: string | null;
  /** True once the fetch has resolved and no incident with this id exists. */
  notFound: boolean;
}

/** Loads a single incident by id through the incidents data-access layer. */
export function useIncident(id: string | undefined): UseIncidentResult {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) {
      // oxlint-disable-next-line react/set-state-in-effect
      setLoading(false);
      // oxlint-disable-next-line react/set-state-in-effect
      setNotFound(true);
      return;
    }

    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);
    // oxlint-disable-next-line react/set-state-in-effect
    setNotFound(false);

    fetchIncidentById(id)
      .then((data) => {
        if (cancelled) return;
        if (data) {
          setIncident(data);
        } else {
          setNotFound(true);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load incident");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  return { incident, loading, error, notFound };
}
