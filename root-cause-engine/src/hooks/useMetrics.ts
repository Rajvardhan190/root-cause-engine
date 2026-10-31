import { useCallback, useEffect, useState } from "react";
import { fetchServiceMetrics, fetchSystemMetrics } from "../services/metricsApi";
import type { ServiceMetrics, SystemMetrics } from "../types/metrics";

interface UseMetricsResult {
  system: SystemMetrics | null;
  /** The machine the system numbers come from (null when no server agent is reporting). */
  machineName: string | null;
  serviceMetrics: ServiceMetrics | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const REFRESH_MS = 15000;

/**
 * Loads real machine load (from the server agent) plus one selected
 * service's latency/error history. Re-fetches when `serviceId` changes and
 * refreshes quietly every 15 seconds.
 */
export function useMetrics(serviceId: string | null): UseMetricsResult {
  const [system, setSystem] = useState<SystemMetrics | null>(null);
  const [machineName, setMachineName] = useState<string | null>(null);
  const [serviceMetrics, setServiceMetrics] = useState<ServiceMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let first = true;

    async function load() {
      try {
        const [systemData, serviceData] = await Promise.all([
          fetchSystemMetrics(),
          serviceId ? fetchServiceMetrics(serviceId) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setSystem(systemData?.metrics ?? null);
        setMachineName(systemData?.serviceName ?? null);
        setServiceMetrics(serviceData);
        setError(null);
      } catch (err: unknown) {
        if (!cancelled && first) setError(err instanceof Error ? err.message : "Failed to load metrics");
      } finally {
        first = false;
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [serviceId, nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return { system, machineName, serviceMetrics, loading, error, refresh };
}
