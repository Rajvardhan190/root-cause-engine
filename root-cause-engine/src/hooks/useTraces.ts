import { useCallback, useEffect, useState } from "react";
import { fetchTraces } from "../services/tracesApi";
import type { Trace } from "../types/trace";

interface UseTracesResult {
  traces: Trace[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useTraces(): UseTracesResult {
  const [traces, setTraces] = useState<Trace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);

    fetchTraces()
      .then((data) => {
        if (!cancelled) setTraces(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load traces");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return { traces, loading, error, refresh };
}
