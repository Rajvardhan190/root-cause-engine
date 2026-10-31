/**
 * Pure, framework-free layout math for the Overview page's "System
 * Awakening" network visualization (`components/home/SystemAwakening.tsx`).
 * Nothing here touches React, the DOM, or app data structures — it only
 * turns a list of service ids into deterministic 2D+depth positions and
 * generates a decorative ambient particle field, so it's trivially
 * testable and reusable from a plain <canvas> render loop.
 *
 * Determinism matters here: the same service list must always produce the
 * same layout (same node in the same place every visit), or the topology
 * would appear to reshuffle itself on every reload, which would read as a
 * bug rather than "a real system's structure."
 */

export interface NetworkNode {
  id: string;
  /** Normalized position in [-1, 1] on both axes, origin at center. */
  x: number;
  y: number;
  /** Depth in [0, 1] — 0 is closest to camera, 1 is furthest. Drives scale/parallax/opacity. */
  z: number;
  /** Per-node phase offset so idle "breathing" motion doesn't look synchronized. */
  breatheOffset: number;
  breatheSpeed: number;
}

export interface AmbientParticle {
  x: number;
  y: number;
  z: number;
  size: number;
  driftAngle: number;
  driftSpeed: number;
  twinkleOffset: number;
  twinkleSpeed: number;
}

/** FNV-1a string hash — fast, deterministic, good-enough distribution for seeding. */
function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — tiny deterministic PRNG seeded from a 32-bit integer. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Smooth ease used throughout the sequence for camera/opacity/scale tweening. */
export function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutExpo(t: number): number {
  const c = clamp(t, 0, 1);
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

/**
 * Lays out `ids` on a golden-angle spiral (the same packing pattern
 * sunflower seeds/phyllotaxis use) so nodes spread evenly from the center
 * outward with no two ever landing on the same ring position, then jitters
 * each one with a per-id-seeded offset so the result reads as an organic
 * constellation rather than a mechanical spiral. Depth (`z`) is likewise
 * seeded per id so the same node is always "near" or "far."
 */
export function layoutNetwork(ids: string[]): Map<string, NetworkNode> {
  const nodes = new Map<string, NetworkNode>();
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const n = Math.max(ids.length, 1);

  ids.forEach((id, i) => {
    const rand = mulberry32(hashString(id));
    // Spiral radius grows with sqrt(i) so ring density stays even; capped
    // well inside [-1, 1] so labels near the edge don't clip.
    const radius = 0.16 + 0.74 * Math.sqrt((i + 0.5) / n);
    const angle = i * goldenAngle + rand() * 0.35;
    const jitterX = (rand() - 0.5) * 0.1;
    const jitterY = (rand() - 0.5) * 0.1;

    nodes.set(id, {
      id,
      x: clamp(Math.cos(angle) * radius + jitterX, -1, 1),
      y: clamp(Math.sin(angle) * radius + jitterY, -1, 1),
      z: rand(),
      breatheOffset: rand() * Math.PI * 2,
      breatheSpeed: 0.35 + rand() * 0.4,
    });
  });

  return nodes;
}

/**
 * A field of faint background points — the "almost completely black
 * screen... very subtle particles/noise" ambient layer behind the named
 * network. Purely decorative: never hit-tested, never labeled.
 */
export function buildAmbientField(count: number, seed = "ambient"): AmbientParticle[] {
  const rand = mulberry32(hashString(seed));
  const particles: AmbientParticle[] = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: rand() * 2 - 1,
      y: rand() * 2 - 1,
      z: rand(),
      size: 0.6 + rand() * 1.6,
      driftAngle: rand() * Math.PI * 2,
      driftSpeed: 0.004 + rand() * 0.01,
      twinkleOffset: rand() * Math.PI * 2,
      twinkleSpeed: 0.3 + rand() * 0.6,
    });
  }
  return particles;
}

/** Compact tag shown next to a node's name at low zoom — mirrors the app's existing ServiceCategory taxonomy. */
const CATEGORY_SHORT_CODE: Record<string, string> = {
  gateway: "GW",
  auth: "AUTH",
  database: "DB",
  payments: "PAY",
  messaging: "MSG",
  compute: "CPU",
};

export function shortCodeForCategory(category: string): string {
  return CATEGORY_SHORT_CODE[category] ?? category.slice(0, 3).toUpperCase();
}
