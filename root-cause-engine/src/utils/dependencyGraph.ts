import type { DependencyEdge } from "../types/dependency";

export interface TopologyLayoutNode {
  id: string;
  layer: number;
  indexInLayer: number;
  layerSize: number;
}

/**
 * Layers every service left-to-right by longest path from an entry point
 * (a service nothing else calls), via Kahn's algorithm with a running
 * "longest distance so far" per node instead of the usual single pass —
 * so a node fed by branches of different depth (e.g. postgres-primary,
 * called by both a 2-hop chain and a 0-hop background worker) settles at
 * the deepest layer, which is what keeps "Service -> Service -> Database"
 * reading strictly left-to-right instead of doubling back.
 *
 * Falls back to layer 0 for any node a cycle prevents from resolving,
 * rather than looping forever — this is a visualization, not a build
 * system, and a fixture typo shouldn't hang the page.
 */
export function computeLayeredLayout(
  serviceIds: string[],
  edges: DependencyEdge[],
): Map<string, TopologyLayoutNode> {
  const layer = new Map<string, number>();
  const inDegree = new Map<string, number>();
  const forward = new Map<string, string[]>();

  for (const id of serviceIds) {
    layer.set(id, 0);
    inDegree.set(id, 0);
    forward.set(id, []);
  }

  for (const edge of edges) {
    if (!forward.has(edge.from) || !inDegree.has(edge.to)) continue;
    forward.get(edge.from)!.push(edge.to);
    inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1);
  }

  const remaining = new Map(inDegree);
  let queue = serviceIds.filter((id) => (remaining.get(id) ?? 0) === 0);
  let processed = 0;
  const guard = serviceIds.length + edges.length + 1;
  let iterations = 0;

  while (queue.length > 0 && iterations < guard) {
    iterations += 1;
    const next: string[] = [];
    for (const id of queue) {
      processed += 1;
      for (const target of forward.get(id) ?? []) {
        layer.set(target, Math.max(layer.get(target) ?? 0, (layer.get(id) ?? 0) + 1));
        const left = (remaining.get(target) ?? 0) - 1;
        remaining.set(target, left);
        if (left === 0) next.push(target);
      }
    }
    queue = next;
  }

  // Anything left unresolved sits in a cycle — park it one layer past
  // whatever fed into it so it still renders instead of vanishing.
  if (processed < serviceIds.length) {
    for (const id of serviceIds) {
      if ((remaining.get(id) ?? 0) > 0) {
        layer.set(id, (layer.get(id) ?? 0) + 1);
      }
    }
  }

  const byLayer = new Map<number, string[]>();
  for (const id of serviceIds) {
    const l = layer.get(id) ?? 0;
    if (!byLayer.has(l)) byLayer.set(l, []);
    byLayer.get(l)!.push(id);
  }

  const result = new Map<string, TopologyLayoutNode>();
  for (const [l, ids] of byLayer) {
    ids.forEach((id, index) => {
      result.set(id, { id, layer: l, indexInLayer: index, layerSize: ids.length });
    });
  }
  return result;
}

/**
 * Every node reachable by repeatedly following "depends on" edges from
 * `id` — the infrastructure it ultimately rests on (e.g. a checkout API
 * walked downstream reaches its database).
 */
export function getDependsOnChain(id: string, edges: DependencyEdge[]): Set<string> {
  const visited = new Set<string>([id]);
  const queue = [id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.from === current && !visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push(edge.to);
      }
    }
  }
  return visited;
}

/**
 * Every node reachable by repeatedly following "depended on by" edges
 * from `id` — everything that would feel an outage of `id`, transitively
 * (a database's full blast radius, not just its direct callers).
 */
export function getDependedOnByChain(id: string, edges: DependencyEdge[]): Set<string> {
  const visited = new Set<string>([id]);
  const queue = [id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of edges) {
      if (edge.to === current && !visited.has(edge.from)) {
        visited.add(edge.from);
        queue.push(edge.from);
      }
    }
  }
  return visited;
}

/** BFS hop distance from `id` following "depended on by" edges (impact direction), for staggering a propagation animation. */
export function getImpactHopDistances(id: string, edges: DependencyEdge[]): Map<string, number> {
  const dist = new Map<string, number>([[id, 0]]);
  const queue = [id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    const d = dist.get(current)!;
    for (const edge of edges) {
      if (edge.to === current && !dist.has(edge.from)) {
        dist.set(edge.from, d + 1);
        queue.push(edge.from);
      }
    }
  }
  return dist;
}
