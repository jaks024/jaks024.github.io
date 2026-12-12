"use client";

import { useEffect, useRef, useState } from "react";
import { type Pt, type Rand, between, gauss, leaf, seeded } from "./paint";

// The shadow of a tree that stands just off the bottom-left corner. It is grown, not
// painted: limbs leave the trunk, taper and fork into branches and twigs, and leaves grow
// along the twigs, densest in the middle of the crown. Everything is drawn as one solid
// shape and shown at a single darkness, the way a real shadow is: overlaps do not get
// darker, and light comes through only where there are gaps between the leaves.

const SHADE = "rgb(12,24,26)";
// The canvas reaches this far past the screen on every side, so the sway never shows
// its edge.
const BLEED = 90;
const LEAF_BATCH = 24;
const SLICE_MS = 8; // painting time per frame

type Tree = {
  tx: number; // where the trunk stands, off screen
  ty: number;
  rx: number; // how far the crown reaches to the side and up
  ry: number;
  from: number; // the directions the limbs grow in, radians up from "right"
  to: number;
  limbs: number;
  depth: number; // how many times branches fork
  s: number; // the size of leaves and branches
  flecks: number; // spots of sun let through the crown
  text?: { w: number; y: number }; // the panel's text: right of w and above y it is clear
};

function treeFor(w: number, h: number): Tree {
  if (w < 640)
    return { tx: w * 0.35, ty: h + 50, rx: w * 0.85, ry: h * 0.55, from: 0.15, to: 2.6, limbs: 6, depth: 6, s: 0.7, flecks: 55, text: { w, y: h * 0.58 } };
  return {
    tx: -40,
    ty: h + 40,
    rx: Math.min(500, w * 0.4),
    ry: Math.min(640, h * 0.74),
    from: 0.04,
    to: 1.52,
    limbs: 6,
    depth: 6,
    s: 0.85,
    flecks: 75,
    text: { w: 400, y: h - Math.min(h * 0.55, 460) },
  };
}

// A generator: it yields now and then, so the tree can be painted a slice per frame.
function* paintTree(ctx: CanvasRenderingContext2D, t: Tree, rand: Rand): Generator<void, void> {
  ctx.fillStyle = SHADE;
  ctx.strokeStyle = SHADE;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();

  // How far out the crown reaches, 1 at the edge of its oval, uneven around it.
  const p1 = rand() * 6;
  const p2 = rand() * 6;
  const edge = (a: number) => 1 + 0.09 * Math.sin(a * 4 + p1) + 0.05 * Math.sin(a * 9 + p2);
  const out = (x: number, y: number) => {
    const dx = (x - t.tx) / t.rx;
    const dy = (t.ty - y) / t.ry;
    return Math.hypot(dx, dy) / edge(Math.atan2(dy, dx));
  };

  // Leaves are filled a batch at a time: faster than one by one, and the same picture,
  // since the shadow is one color. (Much bigger batches get slow to fill.)
  let batch = 0;
  const flush = () => {
    ctx.fill();
    ctx.beginPath();
    batch = 0;
  };
  const fill = (poly: Pt[]) => {
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
    ctx.closePath();
    if (++batch === LEAF_BATCH) flush();
  };

  // A spray of leaves around a point on a twig, pointing roughly along it.
  const leaves = (x: number, y: number, a: number, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      const la = a + gauss(rand) * 1.1;
      const len = between(rand, 10, 21) * t.s;
      const bx = x + gauss(rand) * spread;
      const by = y + gauss(rand) * spread;
      fill(leaf(bx, by, len, len * between(rand, 0.38, 0.55), -la, 7));
    }
  };

  // A branch: a tapering, slightly wandering line that forks at its end.
  const grow = function* (x: number, y: number, a: number, len: number, width: number, depth: number): Generator<void, void> {
    const steps = Math.max(3, Math.round(len / (9 * t.s)));
    const bend = gauss(rand) * 0.35;
    let px = x;
    let py = y;
    let pa = a;
    for (let i = 0; i < steps; i++) {
      pa += bend / steps + gauss(rand) * 0.05;
      const nx = px + (Math.cos(pa) * len) / steps;
      const ny = py - (Math.sin(pa) * len) / steps;
      flush();
      ctx.lineWidth = Math.max(0.8, width * (1 - (0.3 * i) / steps));
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.beginPath();
      // Leaves grow along the smaller branches, thicker toward the middle of the crown.
      if (depth >= 1) {
        const o = out(nx, ny);
        const dense = o < 0.55 ? 3 : o < 0.8 ? 2 : 1;
        if (rand() < 0.55 + depth * 0.06) leaves(nx, ny, pa, (2 + Math.floor(rand() * 3)) * dense, 7 * t.s * dense);
      }
      px = nx;
      py = ny;
    }
    if (depth <= 3) yield;
    const o = out(px, py);
    if (depth >= t.depth || width < 1 || o > 1) {
      if (o < 1.12) leaves(px, py, pa, 9 + Math.floor(rand() * 6), 9 * t.s);
      return;
    }
    const forks = rand() < 0.35 ? 3 : 2;
    const fan = between(rand, 0.45, 0.8);
    for (let k = 0; k < forks; k++) {
      const turn = (k - (forks - 1) / 2) * fan + gauss(rand) * 0.15;
      yield* grow(px, py, pa + turn, len * between(rand, 0.62, 0.82), width * between(rand, 0.55, 0.7), depth + 1);
    }
  };

  const reach = Math.hypot(t.rx, t.ry) / Math.SQRT2;
  for (let i = 0; i < t.limbs; i++) {
    const a = t.from + ((i + 0.5 + gauss(rand) * 0.25) / t.limbs) * (t.to - t.from);
    yield* grow(t.tx, t.ty, a, reach * between(rand, 0.24, 0.32), 24 * t.s, 0);
  }

  // The middle of the crown is thick with leaves from branches you cannot see apart.
  // Spread evenly over its area, so there is shade right down to the trunk.
  const mass = Math.round(400 * ((t.rx * t.ry) / (820 * 1000)));
  for (let i = 0; i < mass; i++) {
    const a = between(rand, t.from, t.to);
    const f = Math.sqrt(rand()) * 0.68;
    const x = t.tx + Math.cos(a) * t.rx * f * edge(a);
    const y = t.ty - Math.sin(a) * t.ry * f * edge(a);
    leaves(x, y, a + gauss(rand) * 0.8, 7, 12 * t.s);
    if (i % 40 === 39) yield;
  }

  flush();

  // Sun flecks: light through small gaps in the leaves lands as soft round spots, all
  // stretched the same way by the low sun. Only a few, and small, behind the text.
  ctx.globalCompositeOperation = "destination-out";
  const flecks = new Path2D();
  const sun = -0.5;
  for (let i = 0, n = 0; i < 3000 && n < t.flecks; i++) {
    const a = between(rand, t.from, t.to);
    const f = Math.sqrt(rand()) * 0.95;
    const x = t.tx + Math.cos(a) * t.rx * f * edge(a);
    const y = t.ty - Math.sin(a) * t.ry * f * edge(a);
    const behindText = t.text && x < t.text.w && y > t.text.y;
    if (behindText && rand() < 0.85) continue;
    n++;
    const r = between(rand, 2.5, behindText ? 4 : 9) * t.s;
    flecks.moveTo(x + Math.cos(sun) * r * 1.45, y + Math.sin(sun) * r * 1.45);
    flecks.ellipse(x, y, r * 1.45, r, sun, 0, Math.PI * 2);
  }
  ctx.fill(flecks);
  ctx.globalCompositeOperation = "source-over";
}

// Two copies of the shadow: a crisp one that keeps the leaves and branches readable, over
// a widely blurred one that gives the shade its softness.
export function TreeShade() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const soft = useRef<HTMLCanvasElement>(null);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    // The tree is painted a slice per frame on a scratch canvas, then copied in whole, so
    // the page never freezes and a half-painted tree never shows.
    let raf = 0;
    const paint = () => {
      cancelAnimationFrame(raf);
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const scratch = document.createElement("canvas");
      scratch.width = Math.round((w + BLEED * 2) * dpr);
      scratch.height = Math.round((h + BLEED * 2) * dpr);
      const ctx = scratch.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, BLEED * dpr, BLEED * dpr);
      const job = paintTree(ctx, treeFor(w, h), seeded(41));
      const slice = () => {
        const end = performance.now() + SLICE_MS;
        while (performance.now() < end) {
          if (job.next().done) {
            for (const c of [canvas.current!, soft.current!]) {
              c.width = scratch.width;
              c.height = scratch.height;
              c.getContext("2d")!.drawImage(scratch, 0, 0);
            }
            setReady(true);
            return;
          }
        }
        raf = requestAnimationFrame(slice);
      };
      raf = requestAnimationFrame(slice);
    };
    paint();
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(paint, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden
      className={`tree-sway pointer-events-none absolute transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}
      style={{ inset: -BLEED, transformOrigin: `${BLEED}px calc(100% - ${BLEED}px)` }}
    >
      <canvas ref={soft} className="absolute inset-0 size-full opacity-[0.34] blur-[14px]" />
      <canvas ref={canvas} className="absolute inset-0 size-full opacity-[0.46] blur-[2.5px]" />
    </div>
  );
}
