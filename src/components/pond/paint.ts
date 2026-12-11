// Watercolor on a 2D canvas, after Tyler Hobbs' layered-polygon method: deform a shape
// many times and stack the results at low opacity, so edges bleed and pigment pools.

export type Pt = [number, number];
export type Rand = () => number;
export type RGB = readonly [number, number, number];

// A small seeded random generator (mulberry32), so the painting is the same on every visit.
export function seeded(seed: number): Rand {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(rand: Rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

export const between = (rand: Rand, a: number, b: number) => a + (b - a) * rand();
export const pick = <T>(rand: Rand, list: readonly T[]) => list[Math.floor(rand() * list.length)];
export const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const shade = (c: RGB, k: number): RGB => [
  Math.min(255, Math.round(c[0] * k)),
  Math.min(255, Math.round(c[1] * k)),
  Math.min(255, Math.round(c[2] * k)),
];

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 12, rot = 0): Pt[] {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    return [cx + x * cos - y * sin, cy + x * sin + y * cos];
  });
}

export const shift = (poly: Pt[], dx: number, dy: number): Pt[] => poly.map(([x, y]) => [x + dx, y + dy]);

// A leaf or petal: from its base at (x, y), `len` long toward `angle`, `width` at its widest.
export function leaf(x: number, y: number, len: number, width: number, angle: number, n = 10): Pt[] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const side = (dir: 1 | -1) =>
    Array.from({ length: n + 1 }, (_, i): Pt => {
      const t = dir === 1 ? i / n : 1 - i / n;
      const along = t * len;
      const half = (width / 2) * Math.sin(Math.PI * t) ** 0.8 * dir;
      return [x + along * cos - half * sin, y + along * sin + half * cos];
    });
  return [...side(1), ...side(-1)];
}

export function quad(a: Pt, c: Pt, b: Pt, n = 10): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });
}

export function tracePath(ctx: CanvasRenderingContext2D, pts: readonly (Pt | V)[]) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = Array.isArray(p) ? p[0] : (p as V).x;
    const y = Array.isArray(p) ? p[1] : (p as V).y;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

type V = { x: number; y: number; v: number };

// Puts a displaced midpoint on every edge, `depth` times. Each point keeps its own
// variance, so some parts of an edge stay crisp while others bleed.
function deform(pts: V[], depth: number, rand: Rand): V[] {
  let cur = pts;
  for (let d = 0; d < depth; d++) {
    const next: V[] = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i];
      const b = cur[(i + 1) % cur.length];
      next.push(a);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const v = (a.v + b.v) / 2;
      next.push({
        x: (a.x + b.x) / 2 + gauss(rand) * len * v,
        y: (a.y + b.y) / 2 + gauss(rand) * len * v,
        v: v * between(rand, 0.7, 1.05),
      });
    }
    cur = next;
  }
  return cur;
}

export type WashOptions = {
  layers?: number; // how many deformed copies to stack
  alpha?: number; // opacity of each copy
  spread?: number; // how far edges bleed
  edge?: number; // how strongly pigment pools at the drying edge
  grain?: number; // granulation dots per square pixel
};

export function wash(ctx: CanvasRenderingContext2D, poly: Pt[], color: RGB, rand: Rand, o: WashOptions = {}) {
  const { layers = 20, alpha = 0.05, spread = 0.2, edge = 0.5, grain = 0 } = o;
  const base = deform(
    poly.map(([x, y]) => ({ x, y, v: spread * between(rand, 0.5, 1.5) })),
    2,
    rand,
  );
  ctx.fillStyle = rgba(color, alpha);
  let last = base;
  for (let i = 0; i < layers; i++) {
    last = deform(base, 3, rand);
    tracePath(ctx, last);
    ctx.fill();
  }
  if (edge > 0) {
    ctx.strokeStyle = rgba(shade(color, 0.72), Math.min(1, alpha * edge * 3));
    ctx.lineWidth = 1;
    tracePath(ctx, last);
    ctx.stroke();
  }
  if (grain > 0) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of base) {
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
    ctx.save();
    tracePath(ctx, base);
    ctx.clip();
    ctx.fillStyle = rgba(shade(color, 0.62), 0.22);
    const n = Math.min(4000, (x1 - x0) * (y1 - y0) * grain);
    for (let i = 0; i < n; i++) {
      const size = between(rand, 0.5, 1.4);
      ctx.fillRect(between(rand, x0, x1), between(rand, y0, y1), size, size);
    }
    ctx.restore();
  }
}

function resample(line: Pt[], n: number): Pt[] {
  const d = [0];
  for (let i = 1; i < line.length; i++) {
    d.push(d[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  }
  const total = d[d.length - 1] || 1;
  const out: Pt[] = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (j < line.length - 2 && d[j + 1] < target) j++;
    const f = Math.min(1, (target - d[j]) / (d[j + 1] - d[j] || 1));
    out.push([line[j][0] + (line[j + 1][0] - line[j][0]) * f, line[j][1] + (line[j + 1][1] - line[j][1]) * f]);
  }
  return out;
}

// A brush stroke along a line: it starts at `start` of full width, swells, and tapers to a point.
export function brush(
  ctx: CanvasRenderingContext2D,
  line: Pt[],
  width: number,
  color: RGB,
  rand: Rand,
  o: { alpha?: number; layers?: number; start?: number } = {},
) {
  const { alpha = 0.4, layers = 3, start = 0.5 } = o;
  const pts = resample(line, 14);
  const n = pts.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const [ax, ay] = pts[Math.max(0, i - 1)];
    const [bx, by] = pts[Math.min(n - 1, i + 1)];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len;
    const ny = (bx - ax) / len;
    const w = (width / 2) * (1 - t) ** 0.7 * (start + (1 - start) * Math.min(1, t * 5));
    left.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
    right.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
  }
  wash(ctx, [...left, ...right.reverse()], color, rand, { layers, alpha, spread: 0.05, edge: 0.3 });
}

// Cold-press paper: fine tooth multiplied over the painting.
export function paperTexture(ctx: CanvasRenderingContext2D, w: number, h: number, rand: Rand, strength: number) {
  const size = 192;
  const tile = document.createElement("canvas");
  tile.width = tile.height = size;
  const t = tile.getContext("2d")!;
  const img = t.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 255 - Math.floor(rand() * rand() * 70);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v - 3;
    img.data[i + 3] = 255;
  }
  t.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = strength;
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// A torn, deckled paper edge as a CSS clip-path.
export function deckle(seed: number, step = 4, depth = 0.7) {
  const r = seeded(seed);
  const pts: string[] = [];
  for (let x = 0; x <= 100; x += step) pts.push(`${x}% ${(r() * depth).toFixed(2)}%`);
  for (let y = step; y <= 100; y += step) pts.push(`${(100 - r() * depth).toFixed(2)}% ${y}%`);
  for (let x = 100 - step; x >= 0; x -= step) pts.push(`${x}% ${(100 - r() * depth).toFixed(2)}%`);
  for (let y = 100 - step; y > 0; y -= step) pts.push(`${(r() * depth).toFixed(2)}% ${y}%`);
  return `polygon(${pts.join(",")})`;
}
