import { useCallback, useEffect, useRef, useState } from "react";
import { fetchServices } from "../services/servicesApi";
import type { Service } from "../types/service";

interface UseServicesResult {
  services: Service[];
  /** True only until the FIRST load finishes. Later refreshes never set it again. */
  loading: boolean;
  /** True while any load (first or later) is in progress, e.g. for a small spinner. */
  refreshing: boolean;
  /** Set only when nothing could be loaded at all; a failed background refresh keeps the last good data. */
  error: string | null;
  /** Re-runs the fetch. Wired to the Services page's Refresh button and to live updates. */
  refresh: () => void;
}

/**
 * Loads the service inventory through the `services/` data-access layer.
 *
 * Background refreshes (every few seconds, from live updates) must never make
 * the page switch to its "Loading…" or error screen: that would unmount
 * everything on it, including a form the person is typing in. So `loading`
 * and `error` describe only the first load; after that, a refresh quietly
 * replaces the data, and a failed refresh keeps showing what was there.
 */
export function useServices(): UseServicesResult {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const loadedOnce = useRef(false);

  useEffect(() => {
    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setRefreshing(true);

    fetchServices()
      .then((data) => {
        if (cancelled) return;
        loadedOnce.current = true;
        setServices(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled && !loadedOnce.current) {
          setError(err instanceof Error ? err.message : "Failed to load services");
        }
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
        setRefreshing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return { services, loading, refreshing, error, refresh };
}
