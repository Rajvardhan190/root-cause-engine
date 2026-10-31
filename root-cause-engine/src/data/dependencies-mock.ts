import type { DependencyEdge } from "../types/dependency";

/**
 * Canonical dependency graph between the services in `services-mock.ts`.
 * This is what a real root-cause engine would use to walk "what could
 * this failure be caused by" and "what else might break" — a critical
 * sync edge into an unhealthy service is exactly the kind of thing an
 * automated investigation should surface first.
 */
export const DEPENDENCIES_FIXTURE: DependencyEdge[] = [
  { id: "dep-1", from: "api-gateway", to: "authentication-service", kind: "sync", critical: true, description: "Validates session tokens on every request" },
  { id: "dep-2", from: "api-gateway", to: "checkout-api", kind: "sync", critical: true, description: "Routes /checkout traffic" },
  { id: "dep-3", from: "checkout-api", to: "payment-service", kind: "sync", critical: true, description: "Authorizes payment before order confirmation" },
  { id: "dep-4", from: "checkout-api", to: "user-service", kind: "sync", critical: false, description: "Fetches shipping/billing profile" },
  { id: "dep-5", from: "checkout-api", to: "inventory-service", kind: "sync", critical: true, description: "Reserves stock at checkout time" },
  { id: "dep-6", from: "checkout-api", to: "order-service", kind: "sync", critical: true, description: "Creates the order record" },
  { id: "dep-7", from: "payment-service", to: "postgres-primary", kind: "datastore", critical: true, description: "Reads/writes payment records" },
  { id: "dep-8", from: "authentication-service", to: "postgres-primary", kind: "datastore", critical: true, description: "Session + credential storage" },
  { id: "dep-9", from: "user-service", to: "postgres-primary", kind: "datastore", critical: true, description: "User profile storage" },
  { id: "dep-10", from: "inventory-service", to: "postgres-primary", kind: "datastore", critical: true, description: "Stock level storage" },
  { id: "dep-11", from: "order-service", to: "postgres-primary", kind: "datastore", critical: true, description: "Order state storage" },
  { id: "dep-12", from: "order-service", to: "notification-service", kind: "async", critical: false, description: "Order confirmation email/SMS" },
  { id: "dep-13", from: "background-worker", to: "postgres-primary", kind: "datastore", critical: false, description: "Batch export/cleanup queries" },
  { id: "dep-14", from: "background-worker", to: "notification-service", kind: "async", critical: false, description: "Digest/report delivery" },
];

export function getUpstreamDependencies(serviceId: string): DependencyEdge[] {
  return DEPENDENCIES_FIXTURE.filter((edge) => edge.from === serviceId);
}

export function getDownstreamDependents(serviceId: string): DependencyEdge[] {
  return DEPENDENCIES_FIXTURE.filter((edge) => edge.to === serviceId);
}
