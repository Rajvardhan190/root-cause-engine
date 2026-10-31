import { useEffect, useState } from "react";
import { fetchAllDependencies } from "../services/dependenciesApi";
import type { DependencyEdge } from "../types/dependency";

interface UseAllDependenciesResult {
  edges: DependencyEdge[];
  loading: boolean;
  error: string | null;
}

/**
 * Loads the full dependency edge list (every service, not just one) through
 * the existing `dependenciesApi.fetchAllDependencies` — the same
 * data-access function `DependenciesPage`'s per-service view is built on top
 * of, just consumed unfiltered here. Nothing about the data layer changes;
 * this is purely a second, additive consumer of an already-exported
 * function, for the Overview page's full-topology visualization.
 */
export function useAllDependencies(): UseAllDependenciesResult {
  const [edges, setEdges] = useState<DependencyEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchAllDependencies()
      .then((data) => {
        if (!cancelled) setEdges(data);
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
  }, []);

  return { edges, loading, error };
}
