import { fetchServiceLinks } from "./serviceLinksApi";
import { fetchServices } from "./servicesApi";
import type { DependencyEdge } from "../types/dependency";

/**
 * Dependencies are the real "depends on" links the user set up (stored in
 * PostgreSQL), shaped for the dependency pages. A link to a database counts
 * as a datastore dependency; every link is treated as one whose failure
 * fails the caller, which is how the root-cause engine reads them too.
 */

export async function fetchAllDependencies(): Promise<DependencyEdge[]> {
  const [links, services] = await Promise.all([fetchServiceLinks(), fetchServices()]);
  const roleById = new Map(services.map((s) => [s.id, s.role]));
  return links.map((l) => ({
    id: `${l.from}>${l.to}`,
    from: l.from,
    to: l.to,
    kind: roleById.get(l.to) === "database" ? "datastore" : "sync",
    critical: true,
  }));
}

export async function fetchServiceDependencies(
  serviceId: string,
): Promise<{ upstream: DependencyEdge[]; downstream: DependencyEdge[] }> {
  const all = await fetchAllDependencies();
  return {
    upstream: all.filter((e) => e.from === serviceId),
    downstream: all.filter((e) => e.to === serviceId),
  };
}
