import { useEffect, useState } from "react";
import { fetchServiceDependencies } from "../services/dependenciesApi";
import type { DependencyEdge } from "../types/dependency";

interface UseDependenciesResult {
  upstream: DependencyEdge[];
  downstream: DependencyEdge[];
  loading: boolean;
  error: string | null;
}

/** Loads a service's upstream/downstream dependency edges. */
export function useDependencies(serviceId: string | null): UseDependenciesResult {
  const [upstream, setUpstream] = useState<DependencyEdge[]>([]);
  const [downstream, setDownstream] = useState<DependencyEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!serviceId) {
      // oxlint-disable-next-line react/set-state-in-effect
      setUpstream([]);
      // oxlint-disable-next-line react/set-state-in-effect
      setDownstream([]);
      // oxlint-disable-next-line react/set-state-in-effect
      setLoading(false);
      return;
    }

    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    // oxlint-disable-next-line react/set-state-in-effect
    setError(null);

    fetchServiceDependencies(serviceId)
      .then((data) => {
        if (cancelled) return;
        setUpstream(data.upstream);
        setDownstream(data.downstream);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load dependencies");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [serviceId]);

  return { upstream, downstream, loading, error };
}
