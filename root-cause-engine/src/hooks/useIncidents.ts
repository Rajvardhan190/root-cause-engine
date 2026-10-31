import { useCallback, useEffect, useRef, useState } from "react";
import { fetchIncidents } from "../services/incidentsApi";
import type { Incident } from "../types/overview";

interface UseIncidentsResult {
  incidents: Incident[];
  /** True only until the first load finishes (background refreshes never set it again). */
  loading: boolean;
  /** Set only when nothing could be loaded at all; a failed background refresh keeps the last good list. */
  error: string | null;
  refresh: () => void;
}

/**
 * Loads the full incident list through the incidents data-access layer.
 * Like useServices, a background refresh never flips the page back to its
 * loading or error screen, so whatever the person is doing on it (typing a
 * search, reading) is never interrupted.
 */
export function useIncidents(): UseIncidentsResult {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const loadedOnce = useRef(false);

  useEffect(() => {
    let cancelled = false;

    fetchIncidents()
      .then((data) => {
        if (cancelled) return;
        loadedOnce.current = true;
        setIncidents(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled && !loadedOnce.current) {
          setError(err instanceof Error ? err.message : "Failed to load incidents");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return { incidents, loading, error, refresh };
}
