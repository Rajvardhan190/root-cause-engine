import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { DependencyEdge } from "../../types/dependency";
import type { SystemMetrics } from "../../types/metrics";
import type { Incident } from "../../types/overview";
import type { Service } from "../../types/service";
import { useInvestigation } from "../../hooks/useInvestigation";
import {
  buildAmbientField,
  clamp,
  easeOutExpo,
  layoutNetwork,
  lerp,
  shortCodeForCategory,
  type AmbientParticle,
  type NetworkNode,
} from "../../lib/networkLayout";
import { summarizeServices, OVERALL_STATUS_LABEL } from "../../utils/overview";
import { cn } from "../../utils/cn";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { Button } from "../ui/Button";
import { ShaderBackground } from "../effects/ShaderBackground";

/**
 * "System Awakening" — the Overview page's hero: a from-scratch, canvas-
 * driven cinematic interactive experience that IS the visual signature of
 * the Root-Cause Engine, not a decoration bolted onto a stats dashboard.
 *
 * Concept: the user isn't looking AT a dashboard, they're descending INTO
 * a living digital system. An autoplay "system coming online" curtain
 * plays once per session, then an ~8-screen scroll journey drives a single
 * persistent (position: sticky) network canvas through a fixed narrative —
 * the network forming, expanding, naming itself, going live, then the
 * Root-Cause Engine's own attention narrowing onto the one real incident
 * already present in this app's data (INC-4471 / checkout-api) and tracing
 * it back to its real root cause. Every number, name, and evidence line
 * shown is this app's real data (`services`, `edges`, `incidents`, and the
 * real `useInvestigation` result) — nothing here is a fabricated demo
 * state. Scrolling is the "playhead": every visual is a pure function of
 * scroll position, so scrolling back up genuinely rewinds the story
 * instead of leaving stale animated state behind.
 *
 * This entirely replaces the previous CoreVisualization + three stat-tile
 * hero, but changes nothing about what data the Home/Overview page shows —
 * System Health / Active Incidents / Data Throughput are still all here,
 * just presented as live HUD readouts instead of Panel cards, per the
 * brief's explicit "not a normal dashboard card" instruction. Clicking a
 * node (or using the "Jump to service" keyboard menu, for users who can't
 * drive a canvas with a mouse) focuses it with a real camera move and
 * surfaces its real stats — that interaction is additive, not a
 * replacement for any existing navigation.
 */

const SECTION_COUNT = 8;
const HERO_VH_PER_SECTION = 92;
const INTRO_SESSION_KEY = "rce.home-awakening-seen";
const AMBIENT_PARTICLE_COUNT = 90;

const COLOR = {
  healthy: "#00f990",
  warning: "#d05bff",
  critical: "#ff003c",
  accent: "#00f0ff",
  textMuted: "#8a9a9b",
} as const;

function statusColor(status: Service["status"]): string {
  if (status === "critical") return COLOR.critical;
  if (status === "warning") return COLOR.warning;
  if (status === "healthy") return COLOR.healthy;
  return COLOR.accent;
}

function hexToRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1)})`;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Camera keyframes by section index — establishing-wide, then a slow push toward the investigation chain. */
function baseZoomForPhase(phase: number): number {
  const zooms = [1.4, 0.6, 0.72, 0.8, 0.86, 0.92, 1.08, 1.7];
  const i = clamp(Math.floor(phase), 0, zooms.length - 1);
  const next = clamp(i + 1, 0, zooms.length - 1);
  const frac = clamp(phase - i, 0, 1);
  return lerp(zooms[i], zooms[next], easeOutExpo(frac));
}

/** How condensed (0.4) vs. fully spread (1) the constellation is — the literal "network expands" beat. */
function spreadMultiplierForPhase(phase: number): number {
  return lerp(0.42, 1, easeOutExpo(clamp(phase / 1.3, 0, 1)));
}

interface DrawnNode {
  id: string;
  sx: number;
  sy: number;
  sr: number;
}

interface SimState {
  nodes: Map<string, NetworkNode>;
  ambient: AmbientParticle[];
  elapsed: number;
  lastTime: number;
  mouse: { x: number; y: number; targetX: number; targetY: number };
  camera: { x: number; y: number; zoom: number };
  drawn: DrawnNode[];
  scrollPhase: number;
  focusedId: string | null;
  chainIds: string[];
  chainCentroid: { x: number; y: number };
}

interface SystemAwakeningProps {
  services: Service[];
  edges: DependencyEdge[];
  incidents: Incident[];
  /** Optional — when present, powers the always-visible "at a glance"
   *  vitals strip under the health verdict. Omitted gracefully (no strip)
   *  rather than showing a placeholder if metrics haven't loaded. */
  system?: SystemMetrics | null;
}

const SECTION_LABELS = [
  "01 · SYSTEM AWAKENING",
  "02 · TOPOLOGY",
  "03 · SERVICES, NAMED",
  "04 · LIVE SIGNAL",
  "05 · ANOMALY",
  "06 · PROPAGATION",
  "07 · INVESTIGATION",
  "08 · ROOT CAUSE",
];

export function SystemAwakening({ services, edges, incidents, system }: SystemAwakeningProps) {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const endOfHeroRef = useRef<HTMLDivElement>(null);
  const mainElRef = useRef<HTMLElement | null>(null);

  const scrollYProgress = useMotionValue(0);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState(0);
  // Reduced motion short-circuits the intro curtain from the very first
  // render (rather than mounting it and dismissing it a moment later in an
  // effect) — same contract as the app-wide BootSequence.
  const [showIntro, setShowIntro] = useState(() => {
    if (prefersReducedMotion) return false;
    try {
      return window.sessionStorage.getItem(INTRO_SESSION_KEY) !== "1";
    } catch {
      return true;
    }
  });

  const summary = useMemo(() => summarizeServices(services), [services]);
  const primaryIncident = useMemo(
    () => incidents.find((i) => i.workflowStatus !== "Resolved") ?? incidents[0] ?? null,
    [incidents],
  );
  const { investigation } = useInvestigation(primaryIncident?.id ?? null);
  const topFactor = investigation?.contributingFactors[0] ?? null;
  // Memoized so the layout effect below (keyed on `chainIds`) doesn't
  // re-run every render — `investigation?.affectedServiceIds` would
  // otherwise be a fresh array reference each time even when unchanged.
  const chainIds = useMemo(() => investigation?.affectedServiceIds ?? [], [investigation]);

  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  // ---- Simulation state lives in a ref: the canvas render loop reads and
  // mutates this every frame without ever going through React state, which
  // is what keeps an 800vh scroll-driven animation smooth. ------------------
  const simRef = useRef<SimState>({
    nodes: new Map(),
    ambient: [],
    elapsed: 0,
    lastTime: 0,
    mouse: { x: 0, y: 0, targetX: 0, targetY: 0 },
    camera: { x: 0, y: 0, zoom: 1.4 },
    drawn: [],
    scrollPhase: 0,
    focusedId: null,
    chainIds: [],
    chainCentroid: { x: 0, y: 0 },
  });

  // `requestDrawRef` is populated once the canvas-setup effect below runs;
  // declared up here (ahead of every effect that calls `requestDraw`) so
  // there's no ambiguity about declaration order for either readers or
  // static analysis. Calling it before the canvas effect has run is a
  // harmless no-op (the canvas effect performs its own initial draw).
  const requestDrawRef = useRef<() => void>(() => {});
  function requestDraw() {
    requestDrawRef.current();
  }

  // (Re)build the layout whenever the real service list changes shape.
  useEffect(() => {
    const ids = services.map((s) => s.id);
    const nodes = layoutNetwork(ids);
    simRef.current.nodes = nodes;
    simRef.current.ambient = buildAmbientField(AMBIENT_PARTICLE_COUNT);
    simRef.current.chainIds = chainIds;
    if (chainIds.length > 0) {
      let cx = 0;
      let cy = 0;
      let n = 0;
      for (const id of chainIds) {
        const node = nodes.get(id);
        if (node) {
          cx += node.x;
          cy += node.y;
          n += 1;
        }
      }
      simRef.current.chainCentroid = n > 0 ? { x: cx / n, y: cy / n } : { x: 0, y: 0 };
    }
  }, [services, chainIds]);

  useEffect(() => {
    simRef.current.focusedId = focusedId;
  }, [focusedId]);

  // ---- Find the actual scrolling ancestor (<main> has overflow-y-auto;
  // window/document never scroll in this app shell). ------------------------
  const rootCallbackRef = useCallback((node: HTMLDivElement | null) => {
    wrapperRef.current = node;
    mainElRef.current = node?.closest("main") ?? null;
  }, []);

  // ---- Manual scroll -> progress mapping (0..1 across the whole hero),
  // driving both the canvas (via a ref, no re-render) and every DOM
  // overlay's opacity/transform (via the shared `scrollYProgress` motion
  // value, which framer-motion's useTransform can subscribe to without a
  // re-render either). Section-change state updates only 8 times total. ----
  useEffect(() => {
    const mainEl = mainElRef.current;
    const wrapper = wrapperRef.current;
    if (!mainEl || !wrapper) return;

    let ticking = false;

    function computeProgress() {
      const wrapper2 = wrapperRef.current;
      const mainEl2 = mainElRef.current;
      if (!wrapper2 || !mainEl2) return;
      const wrapperRect = wrapper2.getBoundingClientRect();
      const mainRect = mainEl2.getBoundingClientRect();
      const wrapperTopInMain = wrapperRect.top - mainRect.top + mainEl2.scrollTop;
      const scrollable = Math.max(wrapper2.offsetHeight - mainEl2.clientHeight, 1);
      const progress = clamp((mainEl2.scrollTop - wrapperTopInMain) / scrollable, 0, 1);
      scrollYProgress.set(progress);
      simRef.current.scrollPhase = progress * SECTION_COUNT;
      const section = clamp(Math.floor(progress * SECTION_COUNT), 0, SECTION_COUNT - 1);
      setActiveSection((prev) => (prev === section ? prev : section));
      requestDraw();
      ticking = false;
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(computeProgress);
    }

    computeProgress();
    mainEl.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      mainEl.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [scrollYProgress]);

  // ---- Canvas setup, resize, render loop -----------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = stickyRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cssW = container.clientWidth || window.innerWidth;
    let cssH = container.clientHeight || window.innerHeight;

    function syncSize() {
      if (!container || !canvas) return;
      cssW = container.clientWidth || window.innerWidth;
      cssH = container.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }
    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);
    syncSize();

    function project(
      nx: number,
      ny: number,
      nz: number,
      w: number,
      h: number,
      spreadMul: number,
      idleRot: number,
    ): [number, number] {
      const sim = simRef.current;
      const cosR = Math.cos(idleRot);
      const sinR = Math.sin(idleRot);
      const rx = nx * cosR - ny * sinR;
      const ry = nx * sinR + ny * cosR;
      const spread = Math.min(w, h) * 0.46;
      const px = (rx * spreadMul + sim.camera.x) * sim.camera.zoom;
      const py = (ry * spreadMul + sim.camera.y) * sim.camera.zoom;
      const parallaxStrength = prefersReducedMotion ? 0 : (1 - nz) * 26;
      const sx = w / 2 + px * spread + sim.mouse.x * parallaxStrength;
      const sy = h / 2 + py * spread + sim.mouse.y * parallaxStrength;
      return [sx, sy];
    }

    // Declared as a `const` arrow function rather than `function draw(...)`:
    // TypeScript only preserves the outer `if (!ctx) return` narrowing
    // (ctx: CanvasRenderingContext2D | null) into a closure when the
    // closure is a const-bound expression, not a hoisted function
    // declaration — with a plain `function draw(){}` every `ctx.*` call
    // below is flagged as possibly-null even though it can't be.
    const draw = (nowMs: number) => {
      if (!canvas) return;
      const sim = simRef.current;
      const dt = sim.lastTime === 0 ? 0.016 : Math.min((nowMs - sim.lastTime) / 1000, 0.05);
      sim.lastTime = nowMs;
      sim.elapsed += dt;

      const w = cssW;
      const h = cssH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const phase = sim.scrollPhase;
      const t = sim.elapsed;

      // ---- Mouse smoothing ----
      if (!prefersReducedMotion) {
        const k = 1 - Math.exp(-dt * 6);
        sim.mouse.x += (sim.mouse.targetX - sim.mouse.x) * k;
        sim.mouse.y += (sim.mouse.targetY - sim.mouse.y) * k;
      }

      // ---- Camera ----
      let targetZoom: number;
      let targetX: number;
      let targetY: number;
      const focusNode = sim.focusedId ? sim.nodes.get(sim.focusedId) : null;
      const spreadMul = spreadMultiplierForPhase(phase);
      if (focusNode) {
        targetZoom = 2.1;
        targetX = -focusNode.x * spreadMul;
        targetY = -focusNode.y * spreadMul;
      } else {
        targetZoom = baseZoomForPhase(phase);
        const investigateT = smoothstep(5, 6.6, phase);
        targetX = -sim.chainCentroid.x * spreadMul * investigateT;
        targetY = -sim.chainCentroid.y * spreadMul * investigateT;
      }
      const camK = prefersReducedMotion ? 1 : 1 - Math.exp(-dt * 3.4);
      sim.camera.zoom += (targetZoom - sim.camera.zoom) * camK;
      sim.camera.x += (targetX - sim.camera.x) * camK;
      sim.camera.y += (targetY - sim.camera.y) * camK;

      const idleRot = prefersReducedMotion ? 0 : Math.sin(t * 0.02) * 0.05 + t * 0.0025;

      // ---- Failure-chain intensity curves (see component doc comment for the narrative mapping) ----
      const failureT = smoothstep(4, 8, phase);
      const attentionT: Record<string, number> = {};
      if (sim.chainIds[0]) attentionT[sim.chainIds[0]] = smoothstep(0, 0.22, failureT);
      if (sim.chainIds[1]) attentionT[sim.chainIds[1]] = smoothstep(0.22, 0.5, failureT);
      if (sim.chainIds[2]) attentionT[sim.chainIds[2]] = smoothstep(0.48, 0.75, failureT);
      const isolateT = smoothstep(0.55, 0.85, failureT);

      // ---- Ambient particles ----
      for (const p of sim.ambient) {
        if (!prefersReducedMotion) {
          p.x += Math.cos(p.driftAngle) * p.driftSpeed * dt * 6;
          p.y += Math.sin(p.driftAngle) * p.driftSpeed * dt * 6;
          if (p.x > 1.2) p.x = -1.2;
          if (p.x < -1.2) p.x = 1.2;
          if (p.y > 1.2) p.y = -1.2;
          if (p.y < -1.2) p.y = 1.2;
        }
        const [sx, sy] = project(p.x, p.y, p.z, w, h, spreadMul, idleRot);
        if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
        const twinkle = prefersReducedMotion ? 0.6 : 0.5 + 0.5 * Math.sin(t * p.twinkleSpeed + p.twinkleOffset);
        const alpha = (0.08 + 0.3 * twinkle) * (1 - p.z * 0.55) * smoothstep(-0.3, 0.4, phase);
        ctx.beginPath();
        ctx.fillStyle = rgba(COLOR.accent, alpha);
        ctx.arc(sx, sy, p.size * (1 - p.z * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // ---- Reveal timing per node (index-seeded stagger) ----
      const ids = Array.from(sim.nodes.keys());
      const revealAt = (id: string) => 0.1 + ids.indexOf(id) * 0.09;

      // ---- Edges ----
      sim.drawn = [];
      for (const edge of edges) {
        const from = sim.nodes.get(edge.from);
        const to = sim.nodes.get(edge.to);
        if (!from || !to) continue;
        const reveal = smoothstep(
          Math.max(revealAt(edge.from), revealAt(edge.to)) + 0.15,
          Math.max(revealAt(edge.from), revealAt(edge.to)) + 0.55,
          phase,
        );
        if (reveal <= 0.001) continue;

        const [fx, fy] = project(from.x, from.y, from.z, w, h, spreadMul, idleRot);
        const [tx, ty] = project(to.x, to.y, to.z, w, h, spreadMul, idleRot);
        const mx = (fx + tx) / 2;
        const my = (fy + ty) / 2;
        const dx = tx - fx;
        const dy = ty - fy;
        const dist = Math.hypot(dx, dy) || 1;
        const bow = Math.min(dist * 0.16, 34);
        const cx = mx - (dy / dist) * bow;
        const cy = my + (dx / dist) * bow;

        const isChainHop =
          sim.chainIds.includes(edge.from) &&
          sim.chainIds.includes(edge.to) &&
          Math.abs(sim.chainIds.indexOf(edge.from) - sim.chainIds.indexOf(edge.to)) === 1;
        const hopIntensity = isChainHop
          ? Math.max(attentionT[edge.from] ?? 0, attentionT[edge.to] ?? 0)
          : 0;
        const dim = isolateT > 0.01 && !isChainHop ? 1 - isolateT * 0.82 : 1;

        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(cx, cy, tx, ty);
        ctx.strokeStyle = rgba(
          hopIntensity > 0.05 ? COLOR.critical : COLOR.accent,
          reveal * dim * (0.16 + hopIntensity * 0.55 + (edge.critical ? 0.08 : 0)),
        );
        ctx.lineWidth = 1 + hopIntensity * 1.4;
        if (!prefersReducedMotion) {
          ctx.setLineDash([5, 5]);
          ctx.lineDashOffset = -t * (14 + hopIntensity * 40);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Traveling packets: ambient low-rate on every revealed edge once
        // signals are "flowing" (phase >= 3), extra fast + bright packets
        // on the active investigation hop while it's lit up.
        const packetBase = smoothstep(3, 3.6, phase) * reveal * dim;
        if (packetBase > 0.02 && !prefersReducedMotion) {
          const speed = 0.25 + hopIntensity * 0.9;
          const packetCount = hopIntensity > 0.1 ? 3 : 1;
          for (let i = 0; i < packetCount; i++) {
            const pt = ((t * speed + i / packetCount) % 1 + 1) % 1;
            const omt = 1 - pt;
            const px = omt * omt * fx + 2 * omt * pt * cx + pt * pt * tx;
            const py = omt * omt * fy + 2 * omt * pt * cy + pt * pt * ty;
            ctx.beginPath();
            ctx.fillStyle = rgba(hopIntensity > 0.05 ? COLOR.critical : COLOR.accent, packetBase * (hopIntensity > 0.05 ? 0.95 : 0.55));
            ctx.arc(px, py, hopIntensity > 0.05 ? 2.4 : 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // ---- Nodes ----
      for (const [id, node] of sim.nodes) {
        const reveal = smoothstep(revealAt(id), revealAt(id) + 0.5, phase);
        if (reveal <= 0.001) continue;
        const service = serviceById.get(id);
        const status = service?.status ?? "unknown";
        const inChain = sim.chainIds.includes(id);
        const intensity = attentionT[id] ?? 0;
        const dim = isolateT > 0.01 && !inChain ? 1 - isolateT * 0.75 : 1;
        const isFocused = sim.focusedId === id;

        const breathe = prefersReducedMotion
          ? 0
          : Math.sin(t * node.breatheSpeed + node.breatheOffset) * 0.012 * (1 - node.z * 0.5);
        const [sx, sy] = project(node.x, node.y + breathe, node.z, w, h, spreadMul, idleRot);

        const baseRadius = lerp(9, 5, node.z) * (1 - node.z * 0.15);
        const focusBoost = isFocused ? 1.5 : 1;
        const radius = baseRadius * (1 + intensity * 0.6) * focusBoost * (0.7 + spreadMul * 0.3);
        const color = statusColor(status);
        const alpha = reveal * dim;

        // Glow
        const glowR = radius * (3.2 + intensity * 3 + (isFocused ? 2.5 : 0));
        const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
        glow.addColorStop(0, rgba(color, 0.5 * alpha));
        glow.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Pulse ring for critical/warning nodes, amplified during their "attention" beat
        if ((status === "critical" || status === "warning" || intensity > 0.05) && !prefersReducedMotion) {
          const pulsePhase = (t * (1.1 + intensity * 1.4)) % 1;
          const ringR = radius * (1.4 + pulsePhase * (2.2 + intensity * 2.4));
          const ringAlpha = (1 - pulsePhase) * alpha * (0.35 + intensity * 0.45);
          ctx.beginPath();
          ctx.strokeStyle = rgba(color, ringAlpha);
          ctx.lineWidth = 1.5;
          ctx.arc(sx, sy, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Core
        ctx.beginPath();
        ctx.fillStyle = rgba("#0a0a0a", alpha);
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.strokeStyle = rgba(color, alpha * (0.7 + intensity * 0.3 + (isFocused ? 0.3 : 0)));
        ctx.lineWidth = isFocused ? 2.2 : 1.4;
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.fillStyle = rgba(color, alpha);
        ctx.arc(sx, sy, radius * 0.34, 0, Math.PI * 2);
        ctx.fill();

        // Label — once services are legible (phase >= 1.6-ish, staggered with reveal)
        const labelAlpha = smoothstep(1.6, 2.3, phase) * alpha;
        if (labelAlpha > 0.02 && service) {
          ctx.font = "600 10.5px 'JetBrains Mono', ui-monospace, monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = rgba("#e5e2e1", labelAlpha * (0.85 + intensity * 0.15));
          ctx.fillText(service.name, sx, sy + radius + 15);
          ctx.font = "600 8px 'JetBrains Mono', ui-monospace, monospace";
          ctx.fillStyle = rgba(COLOR.textMuted, labelAlpha * 0.85);
          ctx.fillText(shortCodeForCategory(service.category), sx, sy + radius + 26);
        }

        sim.drawn.push({ id, sx, sy, sr: Math.max(radius, 14) });
      }
    };

    let rafId = 0;
    let paused = false;

    function loop(now: number) {
      draw(now);
      if (!prefersReducedMotion && !paused) {
        rafId = requestAnimationFrame(loop);
      }
    }

    function requestDraw() {
      if (prefersReducedMotion) {
        draw(performance.now());
      } else if (!rafId && !paused) {
        rafId = requestAnimationFrame(loop);
      }
    }
    requestDrawRef.current = requestDraw;

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        paused = !entry.isIntersecting;
        if (!paused) requestDraw();
        else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(container);

    function handleVisibility() {
      if (document.hidden) {
        paused = true;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        paused = false;
        requestDraw();
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);

    requestDraw();

    function handlePointerMove(e: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      simRef.current.mouse.targetX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      simRef.current.mouse.targetY = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      requestDraw();
    }
    function handlePointerLeave() {
      simRef.current.mouse.targetX = 0;
      simRef.current.mouse.targetY = 0;
    }
    function handleClick(e: MouseEvent) {
      const rect = canvas!.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      let hit: string | null = null;
      let hitDist = Infinity;
      for (const d of simRef.current.drawn) {
        const dist = Math.hypot(px - d.sx, py - d.sy);
        if (dist < Math.max(d.sr, 20) && dist < hitDist) {
          hit = d.id;
          hitDist = dist;
        }
      }
      setFocusedId((prev) => (hit ? (prev === hit ? null : hit) : null));
      requestDraw();
    }

    if (!prefersReducedMotion) {
      canvas.addEventListener("pointermove", handlePointerMove);
      canvas.addEventListener("pointerleave", handlePointerLeave);
    }
    canvas.addEventListener("click", handleClick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerleave", handlePointerLeave);
      canvas.removeEventListener("click", handleClick);
    };
  }, [edges, serviceById, prefersReducedMotion]);

  // ---- Intro curtain dismissal ----
  // (Reduced motion never mounts the curtain at all — see the `showIntro`
  // initializer above — so this effect only ever needs to handle the
  // auto-hold timer and the click/keypress skip.)
  const dismissIntro = useCallback(() => {
    setShowIntro(false);
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // sessionStorage unavailable — just don't persist the skip.
    }
  }, []);
  useEffect(() => {
    if (!showIntro) return;
    const holdTimer = window.setTimeout(dismissIntro, 3400);
    function onKey() {
      dismissIntro();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(holdTimer);
      window.removeEventListener("keydown", onKey);
    };
  }, [showIntro, dismissIntro]);

  function scrollToEnd() {
    endOfHeroRef.current?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
  }

  function scrollToStart() {
    mainElRef.current?.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  }

  // ---- Derived motion values for DOM overlays, all keyed off the single
  // scrollYProgress source of truth. ----
  function useSectionOpacity(index: number) {
    const s = index / SECTION_COUNT;
    const e = (index + 1) / SECTION_COUNT;
    const pad = 0.018;
    return useTransform(scrollYProgress, [s, s + pad, e - pad, e], [0, 1, 1, 0]);
  }
  const titleOpacity = useSectionOpacity(2);
  const glitch = useTransform(
    scrollYProgress,
    [2 / 8, 2.15 / 8, 2.3 / 8, 2.5 / 8, 2.75 / 8],
    [0, 1, 0.55, 0.15, 0],
  );
  const titleY = useTransform(scrollYProgress, [2 / 8, 2.6 / 8], [18, 0]);
  const statusOpacity = useSectionOpacity(3);
  const anomalyOpacity = useSectionOpacity(4);
  const propagationOpacity = useSectionOpacity(5);
  const investigationOpacity = useSectionOpacity(6);
  const revealOpacity = useSectionOpacity(7);
  const scrollHintOpacity = useTransform(scrollYProgress, [0, 0.3 / 8], [1, 0]);
  const heroProgressScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  const focusedService = focusedId ? serviceById.get(focusedId) : null;
  const focusedUpstream = focusedId ? edges.filter((e) => e.from === focusedId) : [];
  const focusedDownstream = focusedId ? edges.filter((e) => e.to === focusedId) : [];

  const calmOverall = summary.overall;
  const throughputK = services.reduce((sum, s) => sum + s.requestsPerSec, 0) / 1000;
  const openIncidentCount = incidents.filter((i) => i.workflowStatus !== "Resolved").length;

  const symptomService = chainIds[0] ? serviceById.get(chainIds[0]) : null;

  return (
    <div ref={rootCallbackRef} className="relative" style={{ height: `${HERO_VH_PER_SECTION * SECTION_COUNT}vh` }}>
      <div
        ref={stickyRef}
        className="sticky top-0 h-screen w-full overflow-hidden bg-[var(--color-bg-base)]"
      >
        <ShaderBackground className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]" />
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Live animated diagram of the Root-Cause Engine's ${services.length}-service dependency network`}
          className="absolute inset-0 h-full w-full cursor-pointer"
        />

        {/* A radial vignette for depth — canvas content stays legible at the
            edges without needing per-particle edge-fade math. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at center, transparent 40%, rgba(5,5,5,0.55) 88%, rgba(5,5,5,0.85) 100%)",
          }}
        />

        {/* A slow, near-invisible scanline sweep — the one purely atmospheric
            texture pulled from the reference mockup's HeroCanvas, kept subtle
            enough to read as "this is a live technical surface" rather than a
            gimmick, and switched off entirely under reduced motion. */}
        {!prefersReducedMotion && (
          <div
            className="pointer-events-none absolute inset-0 overflow-hidden opacity-40 mix-blend-overlay"
            style={{
              backgroundImage: "linear-gradient(rgba(0,240,255,0.35) 1px, transparent 1px)",
              backgroundSize: "100% 3px",
              animation: "scanline-drift 9s linear infinite",
            }}
          />
        )}

        {/* Corner instrumentation labels — the reference mockup's persistent
            "ROOT-CAUSE ENGINE" / status-line corner readouts, reproduced here
            with this app's own real incident count rather than a fixed demo
            string, so the label is never lying about system state. Phones have
            no room for it, and the verdict below says the same. */}
        <div className="pointer-events-none absolute inset-x-4 top-1 z-10 hidden items-center justify-between sm:inset-x-6 sm:flex">
          <span className="data-mono flex items-center gap-1.5 text-[13px] tracking-[0.2em] text-[var(--color-text-muted)]/70">
            <span className="inline-block h-1 w-1 rounded-full bg-[var(--color-accent)]" />
            ROOT-CAUSE ENGINE
          </span>
          <span
            className="data-mono flex items-center gap-1.5 text-[13px] tracking-[0.2em]"
            style={{ color: openIncidentCount > 0 ? COLOR.critical : COLOR.healthy }}
          >
            <span
              className="inline-block h-1 w-1 rounded-full"
              style={{ background: openIncidentCount > 0 ? COLOR.critical : COLOR.healthy }}
            />
            {openIncidentCount > 0
              ? `${openIncidentCount} INCIDENT${openIncidentCount === 1 ? "" : "S"} ACTIVE`
              : "ALL SYSTEMS ACTIVE"}
          </span>
        </div>

        {/* The one thing a first-time user needs before anything else: a
            plain-language verdict, always visible the instant the page
            loads — unlike the HUD readouts further down, this is not
            scroll-gated, because someone who has never used an
            observability tool shouldn't have to scroll to learn whether
            the system is okay. Tapping it jumps straight to "what's
            wrong" (Incidents) when it isn't, or to Services when it is —
            the same real `summary`/`openIncidentCount` data the rest of
            this hero and the corner readouts already use, just stated in
            words instead of a number. */}
        <div className="pointer-events-none absolute inset-x-0 top-[68px] z-10 flex flex-col items-center gap-2 px-4 sm:top-14 sm:px-0">
          <button
            type="button"
            onClick={() => navigate(calmOverall === "healthy" ? "/services" : "/incidents")}
            className="glass-panel pointer-events-auto flex items-center gap-2.5 rounded-full border px-4 py-2 transition-transform hover:scale-[1.02]"
            style={{ borderColor: statusColor(calmOverall) }}
          >
            <span
              className="text-[24px] leading-none"
              style={{ color: statusColor(calmOverall) }}
              aria-hidden="true"
            >
              {calmOverall === "critical" ? "✕" : calmOverall === "warning" ? "⚠" : "✓"}
            </span>
            <span className="flex flex-col items-start text-left leading-tight">
              <span className="text-[19.5px] font-semibold" style={{ color: statusColor(calmOverall) }}>
                {calmOverall === "critical"
                  ? "Critical problem detected"
                  : calmOverall === "warning"
                    ? "Something needs attention"
                    : "All systems healthy"}
              </span>
              <span className="data-mono text-[14px] text-[var(--color-text-muted)]">
                {calmOverall === "healthy"
                  ? `${summary.total} services · ${OVERALL_STATUS_LABEL[calmOverall]}`
                  : `${openIncidentCount} active incident${openIncidentCount === 1 ? "" : "s"} · tap to see what's wrong`}
              </span>
            </span>
          </button>

        {/* A slim, always-visible "at a glance" readout — the rest of the
            brief's Step 1 checklist (active problems, service count, basic
            CPU/memory/network) stated immediately rather than only inside
            the scroll-gated HUD sections further down. Deliberately small
            and unobtrusive: the verdict pill above is the headline, this
            is supporting detail for someone who wants slightly more before
            they even start scrolling. Left out on phones, where it would
            cover the network; the dashboard below shows the same numbers. */}
          <div className="data-mono hidden flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 text-[15px] text-[var(--color-text-muted)] sm:flex">
            <span>
              <span className={openIncidentCount > 0 ? "text-[var(--color-critical)]" : "text-[var(--color-text-secondary)]"}>
                {openIncidentCount}
              </span>{" "}
              active problem{openIncidentCount === 1 ? "" : "s"}
            </span>
            <span className="opacity-40">·</span>
            <span>
              <span className="text-[var(--color-text-secondary)]">{summary.total}</span> services
            </span>
            {system && (
              <>
                <span className="opacity-40">·</span>
                <span>
                  CPU <span className="text-[var(--color-text-secondary)]">{Math.round(system.cpu.current)}%</span>
                </span>
                <span className="opacity-40">·</span>
                <span>
                  MEM <span className="text-[var(--color-text-secondary)]">{Math.round(system.memory.current)}%</span>
                </span>
                {system.network.points.length > 0 && (
                  <>
                    <span className="opacity-40">·</span>
                    <span>
                      NET{" "}
                      <span className="text-[var(--color-text-secondary)]">
                        {Math.round(system.network.current * 10) / 10}
                        {system.network.unit}
                      </span>
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* ---- Accessible parallel to canvas click-to-focus: a keyboard-
             reachable menu doing the exact same thing, for anyone who can't
             drive a canvas with a pointer. ---- */}
        <div className="sr-only">
          <h2>Jump to a service in the network</h2>
          {services.map((s) => (
            <button key={s.id} type="button" onClick={() => setFocusedId((prev) => (prev === s.id ? null : s.id))}>
              Focus {s.name}, status {s.status}
            </button>
          ))}
        </div>

        {/* ---- Section 0/1: scroll hint ---- */}
        <motion.div
          style={{ opacity: scrollHintOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-8 flex flex-col items-center gap-2"
        >
          <span className="label-caps text-[15px] text-[var(--color-text-muted)]">Scroll to enter the system</span>
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, 6, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
            className="h-8 w-px bg-gradient-to-b from-[var(--color-accent)] to-transparent"
          />
        </motion.div>

        {/* ---- Section 1: topology stats ---- */}
        <motion.div
          style={{ opacity: useSectionOpacity(1) }}
          className="pointer-events-none absolute inset-x-0 top-[28%] flex px-4 sm:top-[18%] flex-col items-center gap-2 text-center"
        >
          <span className="label-caps text-[16.5px] tracking-[0.3em] text-[var(--color-accent-strong)]">
            {SECTION_LABELS[1]}
          </span>
          <p className="data-mono text-[22.5px] text-[var(--color-text-secondary)]">
            <AnimatedNumber value={services.length} /> services ·{" "}
            <AnimatedNumber value={edges.length} /> dependencies mapped
          </p>
        </motion.div>

        {/* ---- Section 2: title reveal ---- */}
        <motion.div
          style={{ opacity: titleOpacity, y: titleY, ["--glitch" as string]: glitch }}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3"
        >
          <span className="label-caps text-[16px] tracking-[0.35em] text-[var(--color-text-muted)]">
            {SECTION_LABELS[2]}
          </span>
          <h1 className="title-glitch text-center font-display text-[15vw] font-bold uppercase leading-[0.92] tracking-tight text-[var(--color-text-primary)] sm:text-[9vw] lg:text-[7vw]">
            Root-Cause
            <br />
            Engine
          </h1>
          <p className="max-w-md text-center text-[19.5px] leading-relaxed text-[var(--color-text-secondary)]">
            Every service, named. Every connection, live.
          </p>
        </motion.div>

        {/* ---- Section 3: live signal / status HUD (real data) ---- */}
        <motion.div
          style={{ opacity: statusOpacity }}
          className="pointer-events-none absolute inset-x-0 bottom-[4%] flex sm:bottom-[14%] flex-col items-center gap-4"
        >
          <span className="label-caps text-[16px] tracking-[0.3em] text-[var(--color-text-muted)]">
            {SECTION_LABELS[3]}
          </span>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 text-center sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-10">
            <div className="flex flex-col items-center gap-0.5">
              <span className="label-caps text-[14px] text-[var(--color-text-muted)]">System Health</span>
              <span className="data-mono text-[33px] font-bold text-[var(--color-accent)] drop-shadow-[0_0_14px_var(--color-accent)]">
                <AnimatedNumber value={summary.total === 0 ? 100 : Math.round((summary.healthy / summary.total) * 1000) / 10} decimals={1} />%
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <span className="label-caps text-[14px] text-[var(--color-text-muted)]">System Status</span>
              <span
                className="data-mono text-[33px] font-bold uppercase"
                style={{ color: statusColor(calmOverall), textShadow: `0 0 14px ${statusColor(calmOverall)}` }}
              >
                {OVERALL_STATUS_LABEL[calmOverall]}
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <span className="label-caps text-[14px] text-[var(--color-text-muted)]">Active Incidents</span>
              <span
                className={cn(
                  "data-mono text-[33px] font-bold",
                  openIncidentCount > 0 ? "text-[var(--color-critical)] drop-shadow-[0_0_14px_var(--color-critical)]" : "text-[var(--color-text-disabled)]",
                )}
              >
                <AnimatedNumber value={openIncidentCount} />
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <span className="label-caps text-[14px] text-[var(--color-text-muted)]">Throughput</span>
              <span className="data-mono text-[33px] font-bold text-[var(--color-secondary)] drop-shadow-[0_0_14px_var(--color-secondary)]">
                <AnimatedNumber value={throughputK} decimals={1} />k/s
              </span>
            </div>
          </div>
        </motion.div>

        {/* ---- Section 4: anomaly in focus ---- */}
        {symptomService && (
          <motion.div
            style={{ opacity: anomalyOpacity }}
            className="pointer-events-none absolute inset-x-0 top-[28%] flex px-4 sm:top-[16%] flex-col items-center gap-1.5 text-center"
          >
            <span className="label-caps text-[16px] tracking-[0.3em] text-[var(--color-critical-strong)]">
              {SECTION_LABELS[4]}
            </span>
            <p className="data-mono text-[22.5px] text-[var(--color-text-primary)]">
              <span className="font-bold" style={{ color: statusColor(symptomService.status) }}>
                {symptomService.name}
              </span>{" "}
              — {symptomService.errorRatePct}% error rate, {symptomService.latencyMs}ms latency
            </p>
          </motion.div>
        )}

        {/* ---- Section 5: propagation ---- */}
        {chainIds.length > 1 && (
          <motion.div
            style={{ opacity: propagationOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-[16%] flex flex-col items-center gap-1.5 text-center"
          >
            <span className="label-caps text-[16px] tracking-[0.3em] text-[var(--color-secondary-strong)]">
              {SECTION_LABELS[5]}
            </span>
            <p className="data-mono text-[20px] text-[var(--color-text-secondary)]">
              {chainIds.map((id) => serviceById.get(id)?.name ?? id).join("  →  ")}
            </p>
          </motion.div>
        )}

        {/* ---- Section 6: investigation cause/effect chain ---- */}
        {topFactor && chainIds.length > 0 && (
          <motion.div
            style={{ opacity: investigationOpacity }}
            className="pointer-events-none absolute inset-x-0 top-[28%] flex px-4 sm:top-[14%] flex-col items-center gap-3 text-center"
          >
            <span className="label-caps text-[16px] tracking-[0.3em] text-[var(--color-text-muted)]">
              {SECTION_LABELS[6]}
            </span>
            <div className="glass-panel flex flex-col gap-1.5 rounded-md border border-[var(--color-border-strong)] px-5 py-4">
              {topFactor.evidence.slice(0, 3).map((line, i) => (
                <div key={i} className="flex items-center gap-2 text-left">
                  <span className="data-mono text-[15px] text-[var(--color-accent-strong)]">{`0${i + 1}`}</span>
                  <span className="text-[18px] text-[var(--color-text-secondary)]">{line}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ---- Section 7: root cause reveal ---- */}
        {topFactor && primaryIncident && (
          <motion.div
            style={{ opacity: revealOpacity }}
            className="pointer-events-none absolute inset-x-0 bottom-[10%] flex flex-col items-center gap-3 px-4 text-center"
          >
            <span className="label-caps text-[16px] tracking-[0.3em] text-[var(--color-accent-strong)]">
              {SECTION_LABELS[7]}
            </span>
            <div className="glass-panel glow-active pointer-events-auto flex max-w-lg flex-col items-center gap-3 rounded-md border border-[var(--color-accent)]/50 px-6 py-5">
              <span className="label-caps text-[15px] text-[var(--color-text-muted)]">Probable Root Cause</span>
              <p className="text-[24px] font-medium leading-snug text-[var(--color-text-primary)]">
                {topFactor.description}
              </p>
              <span className="data-mono text-[42px] font-bold text-[var(--color-accent)] drop-shadow-[0_0_16px_var(--color-accent)]">
                <AnimatedNumber value={topFactor.confidencePct} />
                <span className="text-[19.5px] text-[var(--color-text-muted)]"> % confidence</span>
              </span>
              <Button
                variant="primary"
                onClick={() => navigate(`/root-cause?incident=${primaryIncident.id}`)}
              >
                Open Full Investigation →
              </Button>
            </div>
          </motion.div>
        )}

        {/* ---- Focused-node detail panel ---- */}
        <AnimatePresence>
          {focusedService && (
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.25 }}
              className="glass-panel pointer-events-auto absolute right-4 top-4 z-10 w-[280px] rounded-md border border-[var(--color-border-strong)] p-4 sm:right-6 sm:top-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="label-caps text-[14px] text-[var(--color-text-muted)]">
                    {shortCodeForCategory(focusedService.category)}
                  </span>
                  <h3 className="text-[21px] font-semibold text-[var(--color-text-primary)]">{focusedService.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFocusedId(null)}
                  className="label-caps rounded-xs px-1.5 py-0.5 text-[15px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                >
                  Close
                </button>
              </div>
              <p className="mt-2 text-[17px] leading-relaxed text-[var(--color-text-secondary)]">
                {focusedService.description}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="data-mono text-[19.5px] font-bold" style={{ color: statusColor(focusedService.status) }}>
                    {focusedService.latencyMs}ms
                  </div>
                  <div className="label-caps text-[13px] text-[var(--color-text-muted)]">Latency</div>
                </div>
                <div>
                  <div className="data-mono text-[19.5px] font-bold" style={{ color: statusColor(focusedService.status) }}>
                    {focusedService.errorRatePct}%
                  </div>
                  <div className="label-caps text-[13px] text-[var(--color-text-muted)]">Errors</div>
                </div>
                <div>
                  <div className="data-mono text-[19.5px] font-bold text-[var(--color-text-primary)]">
                    {focusedService.requestsPerSec}
                  </div>
                  <div className="label-caps text-[13px] text-[var(--color-text-muted)]">req/s</div>
                </div>
              </div>
              <div className="mt-3 text-left text-[16px] text-[var(--color-text-muted)]">
                {focusedUpstream.length} outbound · {focusedDownstream.length} inbound dependencies
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-3 w-full"
                onClick={() => navigate(`/services?service=${focusedService.id}`)}
              >
                View in Services →
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ---- Persistent chrome: progress rail + skip control ---- */}
        <div className="pointer-events-none absolute inset-y-0 left-4 hidden w-px bg-[var(--color-border)] sm:block sm:left-6">
          <motion.div
            className="w-full origin-top bg-[var(--color-accent)]"
            style={{ height: "100%", scaleY: heroProgressScale, boxShadow: "0 0 8px var(--color-accent)" }}
          />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-4 flex items-center justify-end px-4 sm:top-6 sm:justify-between sm:px-6">
          <span className="hidden label-caps text-[15px] text-[var(--color-text-muted)] sm:inline">
            {SECTION_LABELS[activeSection]}
          </span>
          <button
            type="button"
            onClick={scrollToEnd}
            className="pointer-events-auto label-caps whitespace-nowrap rounded-xs border border-[var(--color-border-strong)] bg-[var(--color-bg-base)]/60 px-2.5 py-1 text-[15px] text-[var(--color-text-muted)] backdrop-blur transition-colors hover:text-[var(--color-text-primary)]"
          >
            Skip to dashboard ↓
          </button>
        </div>

        {/* ---- Intro curtain: autoplay "system coming online" (phases 1-2
             from the brief), once per browser session. ---- */}
        <AnimatePresence>
          {showIntro && !prefersReducedMotion && (
            <IntroCurtain onDismiss={dismissIntro} />
          )}
        </AnimatePresence>
      </div>

      {/* Landmark the caller can scroll back to (used by "Skip to dashboard"
          and by the Quick Actions area's own back-to-top affordance). */}
      <div ref={endOfHeroRef} className="pointer-events-none absolute bottom-0 h-px w-full" />
      <button type="button" onClick={scrollToStart} className="sr-only">
        Back to the top of the network view
      </button>
    </div>
  );
}

interface IntroCurtainProps {
  onDismiss: () => void;
}

const INTRO_LINES = [
  "SYSTEM INITIALIZING",
  "TELEMETRY CONNECTED",
  "SERVICES DISCOVERED",
  "DEPENDENCIES MAPPED",
  "SIGNAL ENGINE ONLINE",
];

/**
 * Phases 1-2 of the brief ("almost completely black... tiny points of
 * light... SYSTEM INITIALIZING / TELEMETRY CONNECTED / ...") as a short
 * autoplay curtain over the (already-rendering) network canvas — dismissible
 * early via click or any keypress, same contract as the app-wide
 * `BootSequence`, but distinct content scoped to this page's own story.
 */
function IntroCurtain({ onDismiss }: IntroCurtainProps) {
  const [lineIndex, setLineIndex] = useState(0);

  useEffect(() => {
    if (lineIndex >= INTRO_LINES.length) return;
    const timer = window.setTimeout(() => setLineIndex((i) => i + 1), 340);
    return () => window.clearTimeout(timer);
  }, [lineIndex]);

  return (
    <motion.div
      onClick={onDismiss}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-center gap-2 bg-[var(--color-bg-base)]"
    >
      <div className="flex h-[130px] w-[300px] flex-col items-start gap-1.5 font-mono text-[16.5px] text-[var(--color-text-muted)] sm:w-[360px]">
        {INTRO_LINES.slice(0, lineIndex).map((line, i) => (
          <motion.div
            key={line}
            initial={{ opacity: 0, x: -14, filter: "blur(3px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center gap-2"
          >
            <span className="text-[var(--color-healthy)]">&#10003;</span>
            <span>{line}</span>
            {i === lineIndex - 1 && (
              <span className="ml-1 inline-block h-3 w-1.5 bg-[var(--color-accent)]" style={{ animation: "boot-cursor-blink 1s step-end infinite" }} />
            )}
          </motion.div>
        ))}
      </div>
      <span className="absolute bottom-8 label-caps text-[15px] text-[var(--color-text-disabled)]">
        Click or press any key to skip
      </span>
    </motion.div>
  );
}
