/**
 * How one service depends on another.
 * - sync: a blocking call in the request path (its failure fails the caller)
 * - async: a queued/best-effort call (its failure degrades but doesn't block)
 * - datastore: a read/write dependency on a database or cache
 */
export type DependencyKind = "sync" | "async" | "datastore";

export interface DependencyEdge {
  id: string;
  /** Service id that depends on `to`. */
  from: string;
  /** Service id being depended on. */
  to: string;
  kind: DependencyKind;
  /** If `to` fails, does `from` fail too (vs. just degrade)? */
  critical: boolean;
  description?: string;
}
