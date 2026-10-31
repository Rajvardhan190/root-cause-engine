import { useCallback, useEffect, useState } from "react";
import { fetchRecentSignals } from "../services/signalsApi";
import type { Signal } from "../types/overview";

interface UseSignalsResult {
  signals: Signal[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

export function useSignals(limit = 8): UseSignalsResult {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);

    fetchRecentSignals(limit)
      .then((data) => {
        if (!cancelled) setSignals(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load signals");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit, nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return { signals, loading, error, refresh };
}
