import type { PondObject } from "@/content";
import {
  type Pt,
  type RGB,
  type Rand,
  between,
  brush,
  ellipse,
  gauss,
  leaf,
  paperTexture,
  pick,
  quad,
  seeded,
  shade,
  shift,
  wash,
} from "./paint";
import type { Theme } from "./themes";

export type Pad = { x: number; y: number; r: number; rot: number; flower: boolean };
export type Spot = { x: number; y: number };

export type Layout = {
  w: number;
  h: number;
  s: number; // scale of everything painted, from the screen size
  portrait: boolean;
  shore: Pt[]; // the water's edge in px; on the right it runs off the screen
  cell: number;
  cols: number;
  rows: number;
  field: Float32Array; // px from each grid cell to the nearest land, 0 on land
  panel: { x: number; y: number; w: number; h: number }; // where the info panel sits
  note: Spot; // the paper with my name
  spots: Spot[]; // the four objects, in branch order
  objectSize: number;
  pads: Pad[];
};

// Shorelines as fractions of the screen, in order around the water. Points past the
// right edge leave that side open water. The big bank of land is at the top left.
const SHORES = {
  wide: [
    [1.2, -0.15],
    [0.8, 0.05],
    [0.62, 0.1],
    [0.5, 0.2],
    [0.36, 0.3],
    [0.22, 0.38],
    [0.1, 0.5],
    [0.06, 0.68],
    [0.12, 0.86],
    [0.3, 0.95],
    [0.52, 0.92],
    [0.72, 0.99],
    [1.2, 1.15],
  ],
  tall: [
    [1.25, -0.1],
    [0.72, 0.05],
    [0.5, 0.11],
    [0.32, 0.2],
    [0.14, 0.3],
    [0.06, 0.48],
    [0.08, 0.72],
    [0.2, 0.93],
    [0.55, 1.02],
    [1.25, 1.1],
  ],
};

// Where the note and the four objects float, as fractions of the screen.
const FLOATERS = {
  wide: { note: [0.56, 0.42], spots: [[0.7, 0.2], [0.86, 0.36], [0.8, 0.7], [0.47, 0.74]] },
  tall: { note: [0.5, 0.25], spots: [[0.76, 0.12], [0.24, 0.36], [0.7, 0.36], [0.85, 0.24]] },
};

// A closed Catmull-Rom curve through the points.
function spline(pts: Pt[], per: number): Pt[] {
  const out: Pt[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([at(p0[0], p1[0], p2[0], p3[0]), at(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

function insidePoly(poly: Pt[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Distance from every grid cell to the nearest land (a two-pass chamfer transform).
function distanceField(shore: Pt[], cols: number, rows: number, cell: number) {
  const d = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) d[j * cols + i] = insidePoly(shore, i * cell, j * cell) ? 1e6 : 0;
  }
  const D = Math.SQRT2;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      let v = d[k];
      if (v === 0) continue;
      if (i > 0) v = Math.min(v, d[k - 1] + 1);
      if (j > 0) {
        v = Math.min(v, d[k - cols] + 1);
        if (i > 0) v = Math.min(v, d[k - cols - 1] + D);
        if (i < cols - 1) v = Math.min(v, d[k - cols + 1] + D);
      }
      d[k] = v;
    }
  }
  for (let j = rows - 1; j >= 0; j--) {
    for (let i = cols - 1; i >= 0; i--) {
      const k = j * cols + i;
      let v = d[k];
      if (v === 0) continue;
      if (i < cols - 1) v = Math.min(v, d[k + 1] + 1);
      if (j < rows - 1) {
        v = Math.min(v, d[k + cols] + 1);
        if (i < cols - 1) v = Math.min(v, d[k + cols + 1] + D);
        if (i > 0) v = Math.min(v, d[k + cols - 1] + D);
      }
      d[k] = v;
    }
  }
  for (let k = 0; k < d.length; k++) d[k] = Math.min(d[k], 1e4) * cell;
  return d;
}

export function shoreDist(l: Layout, x: number, y: number) {
  const i = Math.max(0, Math.min(l.cols - 1, Math.round(x / l.cell)));
  const j = Math.max(0, Math.min(l.rows - 1, Math.round(y / l.cell)));
  return l.field[j * l.cols + i];
}

// The exact distance from (x, y) to the shore line, in px: positive in the water,
// negative on land. Slower than `shoreDist`, so only for points near the shore.
export function shoreSigned(l: Layout, x: number, y: number) {
  const pts = l.shore;
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j];
    const [bx, by] = pts[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const d = (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
    if (d < best) best = d;
  }
  return insidePoly(pts, x, y) ? Math.sqrt(best) : -Math.sqrt(best);
}

// Room to swim: the distance to the shore or to the screen edge, whichever is nearer.
export function room(l: Layout, x: number, y: number) {
  return Math.min(shoreDist(l, x, y), x, y, l.w - x, l.h - y);
}

// The way toward more room. Where the ground is flat, toward open water.
export function roomGradient(l: Layout, x: number, y: number): Pt {
  const e = l.cell;
  let gx = room(l, x + e, y) - room(l, x - e, y);
  let gy = room(l, x, y + e) - room(l, x, y - e);
  if (gx === 0 && gy === 0) {
    gx = l.w * 0.7 - x;
    gy = l.h * 0.5 - y;
  }
  const len = Math.hypot(gx, gy) || 1;
  return [gx / len, gy / len];
}

export function makeLayout(w: number, h: number): Layout {
  const s = Math.min(1.25, Math.max(0.6, Math.min(w, h) / 800));
  const portrait = w < h * 0.85;
  const rand = seeded(7);
  const shape = SHORES[portrait ? "tall" : "wide"].map(([fx, fy]): Pt => [(fx + gauss(rand) * 0.01) * w, (fy + gauss(rand) * 0.01) * h]);
  const shore = spline(shape, 12);
  const cell = 10;
  const cols = Math.ceil(w / cell) + 1;
  const rows = Math.ceil(h / cell) + 1;
  const objectSize = 116 * s;
  const place = ([fx, fy]: number[]): Spot => ({ x: fx * w, y: fy * h });
  const at = FLOATERS[portrait ? "tall" : "wide"];
  const panelH = w < 640 ? h * 0.52 : Math.min(h * 0.8, 720);
  const l: Layout = {
    w,
    h,
    s,
    portrait,
    shore,
    cell,
    cols,
    rows,
    field: distanceField(shore, cols, rows, cell),
    panel: { x: 0, y: h - panelH, w: w < 640 ? w : 460, h: panelH },
    note: place(at.note),
    spots: at.spots.map(place),
    objectSize,
    pads: [],
  };

  // Lily pads in the open water, clear of the floating things and of each other.
  const floaters = [l.note, ...l.spots];
  const want = portrait ? 7 : 11;
  for (let tries = 0; l.pads.length < want && tries < 2000; tries++) {
    const r = between(rand, 22, 40) * s;
    const x = between(rand, 0, w);
    const y = between(rand, 0, h);
    // Clear of the shore, where the waterline moves.
    if (room(l, x, y) < r + 44 * s) continue;
    if (floaters.some((o) => Math.hypot(o.x - x, o.y - y) < r + objectSize * 0.65)) continue;
    // Far enough apart that two pads pushed toward each other never meet.
    if (l.pads.some((o) => Math.hypot(o.x - x, o.y - y) < r + o.r + 36 * s)) continue;
    l.pads.push({ x, y, r, rot: rand() * Math.PI * 2, flower: false });
  }
  // A lotus on the two smallest pads. Frogs use the others.
  [...l.pads].sort((a, b) => a.r - b.r).slice(0, 2).forEach((p) => (p.flower = true));
  return l;
}

// Shadows under the floating objects, which look the same in every theme.
const SHADOW: RGB = [24, 54, 58];

// Painting a theme takes long enough to drop frames, so the painters below are
// generators: they pause after each stroke group, and the caller decides how much to
// paint per frame. `finish` paints everything at once.
export function finish<T>(job: Generator<void, T>): T {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

// The bottom layer: paper, land and water. Fish swim on top of it.
// The ground and the water are painted apart, each across the whole screen, with no
// shore in either: the water shader lays the water over the ground up to a waterline
// that moves. Without WebGL, the water is laid over the ground inside the shore.
export function* paintWater(ctx: CanvasRenderingContext2D, ground: CanvasRenderingContext2D, l: Layout, t: Theme): Generator<void, void> {
  const rand = seeded(11);
  const { w, h, s } = l;

  // Ground: earth and grass washes on the land and under the shallows, where the water
  // can pull back from it.
  const g = seeded(13);
  ground.fillStyle = `rgb(${t.paper.join(",")})`;
  ground.fillRect(0, 0, w, h);
  for (let i = 0, n = 0; i < 1200 && n < 110; i++) {
    const x = between(g, -0.05, 1.05) * w;
    const y = between(g, -0.05, 1.05) * h;
    if (shoreDist(l, x, y) > 70 * s) continue;
    n++;
    const r = between(g, 60, 160) * s;
    wash(ground, ellipse(x, y, r, r * between(g, 0.6, 1), 10, g() * 3), pick(g, t.land), g, {
      layers: 10,
      alpha: 0.06,
      spread: 0.25,
      edge: 0.2,
    });
    yield;
  }
  paperTexture(ground, w, h, g, 0.35);
  yield;

  // Water: pale in the shallows, deeper the farther it is from the shore.
  ctx.fillStyle = `rgb(${t.paper.join(",")})`;
  ctx.fillRect(0, 0, w, h);
  const all: Pt[] = [
    [-60, -60],
    [w + 60, -60],
    [w + 60, h + 60],
    [-60, h + 60],
  ];
  wash(ctx, all, t.rim, rand, { layers: 26, alpha: 0.06, spread: 0.02, edge: 0 });
  yield;
  const depths: [number, RGB, number][] = [
    [70, t.depths[0], 0.04],
    [140, t.depths[1], 0.04],
    [220, t.depths[2], 0.035],
  ];
  for (const [min, c, a] of depths) {
    for (let i = 0, n = 0; i < 600 && n < 7; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const d = shoreDist(l, x, y);
      if (d < min * s) continue;
      n++;
      const r = Math.max(30 * s, d - min * s * 0.6);
      wash(ctx, ellipse(x, y, r * 1.3, r, 14, gauss(rand) * 0.3), c, rand, { layers: 10, alpha: a, spread: 0.15, edge: 0.1 });
      yield;
    }
  }

  // Weeds and pebbles under the water near the shore.
  for (let i = 0, n = 0; i < 1500 && n < 60; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const d = shoreDist(l, x, y);
    if (d < 6 * s || d > 55 * s) continue;
    n++;
    const r = between(rand, 8, 28) * s;
    wash(ctx, ellipse(x, y, r, r * between(rand, 0.5, 0.9), 9, rand() * 3), pick(rand, t.under), rand, {
      layers: 8,
      alpha: 0.05,
      spread: 0.3,
      edge: 0.2,
    });
    yield;
  }

  // Moonlight: a soft glow on the open water with a bright, broken reflection.
  if (t.moon) {
    const mx = w * (l.portrait ? 0.62 : 0.74);
    const my = h * (l.portrait ? 0.3 : 0.28);
    const glow = ctx.createRadialGradient(mx, my, 0, mx, my, 220 * s);
    glow.addColorStop(0, `rgba(${t.moon.join(",")},0.16)`);
    glow.addColorStop(1, `rgba(${t.moon.join(",")},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 220 * s, my - 220 * s, 440 * s, 440 * s);
    wash(ctx, ellipse(mx, my, 34 * s, 34 * s, 16), t.moon, rand, { layers: 10, alpha: 0.12, spread: 0.06, edge: 0.6 });
    for (let i = 0; i < 7; i++) {
      const y = my + (i - 3) * 13 * s;
      const half = (52 - Math.abs(i - 3) * 13) * s;
      wash(ctx, ellipse(mx + gauss(rand) * 10 * s, y, half, 1.8 * s, 10), t.moon, rand, { layers: 5, alpha: 0.08, spread: 0.2, edge: 0 });
    }
    yield;
  }

  paperTexture(ctx, w, h, rand, 0.35);
}

// The surface layer: rocks, plants, lily pads and an overhanging tree. It covers the fish.
// What sits on the water and the banks, on layers that move differently in the wind:
// lily pads drift, rocks hold still, tall plants and grass sway from their roots.
export type SurfaceLayers = Record<"pads" | "rocks" | "plants" | "grass", CanvasRenderingContext2D>;

// Where each plant is rooted. A weight below 1 makes a plant stiffer (the tree).
export type Roots = { tall: [number, number, number][]; short: [number, number][] };

export function* paintSurface({ pads, rocks, plants, grass }: SurfaceLayers, l: Layout, t: Theme): Generator<void, Roots> {
  const roots: Roots = { tall: [], short: [] };
  const rand = seeded(23);
  const { s, w, h } = l;
  const edge = l.shore.filter(([x, y]) => x > -30 && y > -30 && x < w + 30 && y < h + 30);
  const onLand = (): Pt | null => {
    for (let i = 0; i < 80; i++) {
      const x = rand() * w;
      const y = rand() * h;
      if (shoreDist(l, x, y) === 0) return [x, y];
    }
    return null;
  };

  // Rocks in clusters along the shore, with reeds among some of them.
  const clusters = l.portrait ? 7 : 11;
  for (let k = 0; k < clusters; k++) {
    const [bx, by] = edge[Math.floor(((k + rand() * 0.6) / clusters) * edge.length) % edge.length];
    const n = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      rock(rocks, bx + gauss(rand) * 24 * s, by + gauss(rand) * 20 * s, between(rand, 14, 42) * s, rand, t);
      yield;
    }
    if (rand() < 0.75) {
      const [rx, ry] = pick(rand, edge);
      reeds(plants, rx, ry, s, rand, t);
      roots.tall.push([rx, ry, 1]);
      yield;
    }
  }

  // The banks: bushes, wildflowers and grass.
  for (let k = 0; k < (l.portrait ? 4 : 7); k++) {
    const p = onLand();
    if (p) {
      leafy(plants, p[0], p[1], s, rand, t);
      roots.tall.push([p[0], p[1], 0.8]);
      yield;
    }
  }
  for (let k = 0; k < (l.portrait ? 7 : 14); k++) {
    const p = onLand();
    if (p) {
      flowers(grass, p[0], p[1], s, rand, t);
      roots.short.push(p);
      yield;
    }
  }
  for (let k = 0; k < 70; k++) {
    const p = onLand();
    if (p) {
      tuft(grass, p[0], p[1], s, rand, t);
      roots.short.push(p);
      yield;
    }
  }
  for (let k = 0; k < 30; k++) {
    const [x, y] = pick(rand, edge);
    tuft(grass, x, y, s, rand, t);
    roots.short.push([x, y]);
    yield;
  }

  for (const p of l.pads) {
    pad(pads, p, s, rand, t);
    yield;
  }
  yield* canopy(plants, l, rand, [0, 0], t);
  roots.tall.push([0, 0, 0.35]);
  if (t.lantern) lantern(rocks, edge, l, rand);
  yield;
  paperTexture(rocks, w, h, rand, 0.18);
  return roots;
}

// A paper lantern on the bank, with its warm light falling around it.
function lantern(ctx: CanvasRenderingContext2D, edge: Pt[], l: Layout, rand: Rand) {
  const { s } = l;
  const [x, y] = edge
    .filter(([ex, ey]) => ex > 0 && ey > 0 && ex < l.w && ey < l.h && !(ex < l.panel.x + l.panel.w && ey > l.panel.y))
    .sort((a, b) => a[1] - b[1])[0] ?? [l.w * 0.4, l.h * 0.2];
  const lx = x - 30 * s;
  const ly = y - 26 * s;
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, 200 * s);
  glow.addColorStop(0, "rgba(255,196,110,0.34)");
  glow.addColorStop(0.35, "rgba(255,180,90,0.12)");
  glow.addColorStop(1, "rgba(255,170,80,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 200 * s, ly - 200 * s, 400 * s, 400 * s);
  wash(ctx, ellipse(lx, ly, 9 * s, 11 * s, 12), [255, 214, 140], rand, { layers: 10, alpha: 0.3, spread: 0.06, edge: 0.4 });
  wash(ctx, ellipse(lx, ly, 4 * s, 5 * s, 10), [255, 244, 210], rand, { layers: 6, alpha: 0.4, spread: 0.1, edge: 0 });
  brush(ctx, [[lx - 8 * s, ly - 12 * s], [lx + 8 * s, ly - 12 * s]], 2.4 * s, [50, 36, 28], rand, { alpha: 0.8, layers: 1, start: 1 });
}

function flowers(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand, t: Theme) {
  const c = pick(rand, t.flowers);
  const n = 5 + Math.floor(rand() * 6);
  for (let i = 0; i < n; i++) {
    const r = between(rand, 2.5, 5) * s;
    const px = x + gauss(rand) * 16 * s;
    const py = y + gauss(rand) * 12 * s;
    wash(ctx, ellipse(px, py, r, r, 7), c, rand, { layers: 5, alpha: 0.3, spread: 0.2, edge: 0.5 });
  }
}

function rock(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rand: Rand, t: Theme) {
  const shape = ellipse(x, y, r, r * between(rand, 0.65, 0.9), 9, rand() * Math.PI);
  wash(ctx, shift(shape, r * 0.25, r * 0.32), t.shadow, rand, { layers: 8, alpha: 0.05, spread: 0.2, edge: 0 });
  const c = pick(rand, t.rock);
  wash(ctx, shape, c, rand, { layers: 16, alpha: 0.08, spread: 0.18, edge: 0.6, grain: 0.01 });
  wash(ctx, ellipse(x + r * 0.22, y + r * 0.22, r * 0.7, r * 0.5, 9, rand() * 3), shade(c, 0.75), rand, {
    layers: 8,
    alpha: 0.06,
    spread: 0.2,
    edge: 0,
  });
  wash(ctx, ellipse(x - r * 0.28, y - r * 0.3, r * 0.45, r * 0.3, 9, -0.6), t.rockHi, rand, {
    layers: 8,
    alpha: 0.07,
    spread: 0.2,
    edge: 0,
  });
  if (rand() < 0.4) {
    wash(ctx, ellipse(x - r * 0.1, y - r * 0.35, r * 0.35, r * 0.2, 9), t.moss, rand, {
      layers: 6,
      alpha: 0.07,
      spread: 0.3,
      edge: 0,
    });
  }
}

function reeds(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand, t: Theme) {
  const n = 7 + Math.floor(rand() * 8);
  const lean = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    // Reeds splay out all around their clump, leaning a little one way.
    const a = lean + gauss(rand) * 1.2;
    const len = between(rand, 40, 95) * s;
    const end: Pt = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    const b = a + gauss(rand) * 0.3;
    const mid: Pt = [x + Math.cos(b) * len * 0.5, y + Math.sin(b) * len * 0.5];
    brush(ctx, quad([x, y], mid, end), between(rand, 2.5, 4.5) * s, pick(rand, t.reed), rand, {
      alpha: 0.35,
      layers: 3,
      start: 0.8,
    });
    if (rand() < 0.25) {
      wash(ctx, ellipse(x + Math.cos(a) * len * 0.8, y + Math.sin(a) * len * 0.8, 7 * s, 2.6 * s, 8, a), t.cattail, rand, {
        layers: 6,
        alpha: 0.2,
        spread: 0.1,
        edge: 0.4,
      });
    }
  }
}

function leafy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand, t: Theme) {
  const n = 7 + Math.floor(rand() * 4);
  const turn = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + gauss(rand) * 0.15;
    const len = between(rand, 40, 75) * s;
    const c = pick(rand, t.leafy);
    wash(ctx, leaf(x, y, len, len * 0.42, a), c, rand, { layers: 10, alpha: 0.08, spread: 0.08, edge: 0.7 });
    brush(ctx, [[x, y], [x + Math.cos(a) * len * 0.85, y + Math.sin(a) * len * 0.85]], 1.6 * s, shade(c, 1.35), rand, {
      alpha: 0.3,
      layers: 1,
      start: 1,
    });
  }
}

// Seen from above, a tuft of grass is a small starburst of blades around its root.
function tuft(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand, t: Theme) {
  const n = 7 + Math.floor(rand() * 6);
  const turn = rand() * Math.PI * 2;
  const c = pick(rand, t.reed);
  wash(ctx, ellipse(x, y, 3.5 * s, 3.5 * s, 7), shade(c, 0.7), rand, { layers: 4, alpha: 0.25, spread: 0.2, edge: 0 });
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + gauss(rand) * 0.25;
    const len = between(rand, 7, 17) * s;
    const b = a + gauss(rand) * 0.35;
    const mid: Pt = [x + Math.cos(b) * len * 0.55, y + Math.sin(b) * len * 0.55];
    brush(ctx, quad([x, y], mid, [x + Math.cos(a) * len, y + Math.sin(a) * len], 6), 1.8 * s, shade(c, between(rand, 0.9, 1.15)), rand, {
      alpha: 0.45,
      layers: 1,
      start: 1,
    });
  }
}

function pad(ctx: CanvasRenderingContext2D, p: Pad, s: number, rand: Rand, t: Theme) {
  const { x, y, r, rot } = p;
  const notch = 0.28;
  const shape: Pt[] = [[x, y]];
  for (let i = 0; i <= 20; i++) {
    const a = rot + notch + (i / 20) * (Math.PI * 2 - notch * 2);
    shape.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  wash(ctx, shift(shape, 3 * s, 4 * s), t.shadow, rand, { layers: 6, alpha: 0.06, spread: 0.1, edge: 0 });
  const c = pick(rand, t.pads);
  wash(ctx, shape, c, rand, { layers: 14, alpha: 0.085, spread: 0.08, edge: 0.8, grain: 0.006 });
  wash(ctx, ellipse(x - r * 0.15, y - r * 0.15, r * 0.5, r * 0.45, 10), t.padHi, rand, {
    layers: 8,
    alpha: 0.05,
    spread: 0.2,
    edge: 0,
  });
  for (let i = 1; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    brush(ctx, [[x, y], [x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85]], 1.3 * s, t.vein, rand, {
      alpha: 0.3,
      layers: 1,
      start: 1,
    });
  }
  if (p.flower) lotus(ctx, x + r * 0.1, y - r * 0.05, r * 0.72, rand, t);
}

function lotus(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rand: Rand, t: Theme) {
  const turn = rand() * Math.PI;
  for (let i = 0; i < 10; i++) {
    const a = turn + (i / 10) * Math.PI * 2;
    wash(ctx, leaf(x, y, r, r * 0.42, a, 8), t.lotus[0], rand, { layers: 8, alpha: 0.1, spread: 0.08, edge: 0.7 });
  }
  for (let i = 0; i < 6; i++) {
    const a = turn + 0.3 + (i / 6) * Math.PI * 2;
    wash(ctx, leaf(x, y, r * 0.6, r * 0.34, a, 8), t.lotus[1], rand, { layers: 8, alpha: 0.12, spread: 0.08, edge: 0.5 });
  }
  wash(ctx, ellipse(x, y, r * 0.16, r * 0.16, 9), t.lotus[2], rand, { layers: 8, alpha: 0.2, spread: 0.15, edge: 0.5 });
}

// A tree leaning in over one corner, with its shade on the water.
function* canopy(ctx: CanvasRenderingContext2D, l: Layout, rand: Rand, [kx, ky]: Pt, t: Theme): Generator<void, void> {
  const { s } = l;
  const toward = Math.atan2(l.h * 0.6 - ky, l.w * 0.6 - kx);
  const reach = (l.portrait ? 150 : 260) * s;
  const blobs = Array.from({ length: 13 }, () => {
    const a = toward + gauss(rand) * 0.5;
    const d = between(rand, 0, reach);
    return { x: kx + Math.cos(a) * d, y: ky + Math.sin(a) * d, r: between(rand, 45, 100) * s };
  });
  for (const b of blobs) {
    wash(ctx, ellipse(b.x + 26 * s, b.y + 34 * s, b.r, b.r * 0.85, 10, rand() * 3), t.shadow, rand, {
      layers: 6,
      alpha: 0.035,
      spread: 0.25,
      edge: 0,
    });
    yield;
  }
  for (const b of blobs) {
    wash(ctx, ellipse(b.x, b.y, b.r, b.r * 0.85, 10, rand() * 3), pick(rand, t.canopy), rand, {
      layers: 14,
      alpha: 0.065,
      spread: 0.28,
      edge: 0.5,
      grain: 0.002,
    });
    yield;
  }
  for (const b of blobs.slice(0, 7)) {
    wash(ctx, ellipse(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.4, b.r * 0.3, 9), t.canopyHi, rand, {
      layers: 6,
      alpha: 0.06,
      spread: 0.25,
      edge: 0,
    });
  }
}

// The floating objects, each painted in an S x S box around its center.
export const NOTE_TILT = -0.12;
export function paintObject(ctx: CanvasRenderingContext2D, kind: PondObject | "note", S: number) {
  const rand = seeded(kind.length * 97 + 5);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  const shadow = (poly: Pt[]) => wash(ctx, shift(poly, S * 0.04, S * 0.05), SHADOW, rand, { layers: 8, alpha: 0.07, spread: 0.12, edge: 0 });

  if (kind === "note") {
    // A small sheet of paper with a folded corner. The name is written on it in HTML.
    ctx.rotate(NOTE_TILT);
    const sheet: Pt[] = [
      [-0.38 * S, -0.27 * S],
      [0.38 * S, -0.27 * S],
      [0.38 * S, 0.14 * S],
      [0.25 * S, 0.27 * S],
      [-0.38 * S, 0.27 * S],
    ];
    shadow(sheet);
    wash(ctx, sheet, [250, 246, 236], rand, { layers: 12, alpha: 0.24, spread: 0.015, edge: 0.9 });
    wash(ctx, [[0.38 * S, 0.14 * S], [0.25 * S, 0.27 * S], [0.26 * S, 0.15 * S]], [218, 210, 192], rand, {
      layers: 8,
      alpha: 0.22,
      spread: 0.02,
      edge: 0.6,
    });
    wash(ctx, ellipse(-0.25 * S, 0.17 * S, 0.1 * S, 0.07 * S, 10), [120, 170, 180], rand, { layers: 8, alpha: 0.05, spread: 0.3, edge: 0.6 });
    for (const y of [0.09, 0.17]) {
      brush(ctx, [[-0.28 * S, y * S], [0.18 * S, y * S]], 0.012 * S, [150, 140, 125], rand, { alpha: 0.3, layers: 1, start: 1 });
    }
  } else if (kind === "palette") {
    ctx.rotate(-0.35);
    // A wooden palette with a thumb hole and dabs of paint, bleeding a little into the water.
    const notch = Math.PI * 0.93;
    const board: Pt[] = Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * Math.PI * 2;
      const d = Math.atan2(Math.sin(a - notch), Math.cos(a - notch));
      const k = 1 - 0.3 * Math.exp(-(d * d) / 0.06);
      return [Math.cos(a) * 0.42 * S * k, Math.sin(a) * 0.31 * S * k];
    });
    shadow(board);
    wash(ctx, board, [206, 164, 112], rand, { layers: 14, alpha: 0.13, spread: 0.03, edge: 0.8, grain: 0.03 });
    brush(ctx, [[-0.2 * S, -0.12 * S], [0.25 * S, -0.16 * S]], 0.01 * S, [170, 124, 76], rand, { alpha: 0.25, layers: 1, start: 1 });
    brush(ctx, [[-0.1 * S, 0.18 * S], [0.3 * S, 0.1 * S]], 0.01 * S, [170, 124, 76], rand, { alpha: 0.2, layers: 1, start: 1 });
    const dabs: [number, number, RGB][] = [
      [0.02, -0.19, [206, 64, 70]],
      [0.17, -0.17, [236, 184, 64]],
      [0.29, -0.07, [96, 168, 96]],
      [0.31, 0.07, [72, 116, 196]],
      [0.2, 0.17, [140, 92, 176]],
      [0.03, 0.2, [248, 246, 240]],
    ];
    for (const [x, y, c] of dabs) {
      wash(ctx, ellipse(x * S, y * S, 0.058 * S, 0.048 * S, 12), c, rand, { layers: 10, alpha: 0.2, spread: 0.12, edge: 0.6 });
    }
    wash(ctx, ellipse(0.4 * S, 0.12 * S, 0.12 * S, 0.08 * S, 12), [72, 116, 196], rand, { layers: 10, alpha: 0.03, spread: 0.4, edge: 0.3 });
    // The thumb hole shows the water through it.
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.ellipse(-0.17 * S, 0.06 * S, 0.055 * S, 0.048 * S, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  } else if (kind === "laptop") {
    ctx.rotate(0.3);
    // An open laptop seen from above: the lid tilted back above the keyboard.
    const box = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
      [x0 * S, y0 * S],
      [x1 * S, y0 * S],
      [x1 * S, y1 * S],
      [x0 * S, y1 * S],
    ];
    shadow(box(-0.38, -0.27, 0.38, 0.29));
    wash(ctx, box(-0.38, -0.27, 0.38, -0.02), [196, 200, 206], rand, { layers: 12, alpha: 0.2, spread: 0.02, edge: 0.9 });
    wash(ctx, box(-0.33, -0.235, 0.33, -0.05), [44, 58, 76], rand, { layers: 12, alpha: 0.22, spread: 0.02, edge: 0.7 });
    const code: [number, number, number, RGB][] = [
      [-0.28, -0.2, 0.0, [130, 196, 170]],
      [-0.24, -0.165, 0.12, [232, 196, 120]],
      [-0.24, -0.13, -0.02, [150, 180, 232]],
      [-0.28, -0.095, 0.06, [230, 140, 150]],
    ];
    for (const [x0, y, x1, c] of code) brush(ctx, [[x0 * S, y * S], [x1 * S, y * S]], 0.014 * S, c, rand, { alpha: 0.5, layers: 1, start: 1 });
    wash(ctx, box(-0.4, -0.02, 0.4, 0.29), [214, 218, 222], rand, { layers: 12, alpha: 0.22, spread: 0.02, edge: 0.9 });
    brush(ctx, [[-0.38 * S, -0.02 * S], [0.38 * S, -0.02 * S]], 0.014 * S, [140, 146, 154], rand, { alpha: 0.4, layers: 1, start: 1 });
    ctx.fillStyle = "rgba(96,104,116,0.5)";
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < 11; k++) ctx.fillRect((-0.32 + k * 0.059) * S, (0.015 + r * 0.04) * S, 0.047 * S, 0.03 * S);
    }
    wash(ctx, box(-0.1, 0.19, 0.1, 0.265), [186, 192, 198], rand, { layers: 8, alpha: 0.25, spread: 0.02, edge: 0.6 });
  } else if (kind === "bottle") {
    ctx.rotate(0.5);
    const body = ellipse(-0.04 * S, 0, 0.27 * S, 0.11 * S, 16);
    const neck = ellipse(0.28 * S, 0, 0.09 * S, 0.045 * S, 12);
    shadow(body);
    wash(ctx, body, [168, 208, 184], rand, { layers: 12, alpha: 0.09, spread: 0.04, edge: 0.9 });
    wash(ctx, neck, [168, 208, 184], rand, { layers: 10, alpha: 0.09, spread: 0.04, edge: 0.9 });
    wash(ctx, ellipse(0.39 * S, 0, 0.04 * S, 0.042 * S, 10), [184, 142, 96], rand, { layers: 10, alpha: 0.2, spread: 0.08, edge: 0.6 });
    // The rolled message inside.
    const scroll: Pt[] = [
      [-0.2 * S, -0.05 * S],
      [0.12 * S, -0.05 * S],
      [0.12 * S, 0.05 * S],
      [-0.2 * S, 0.05 * S],
    ];
    wash(ctx, scroll, [244, 234, 208], rand, { layers: 10, alpha: 0.2, spread: 0.03, edge: 0.6 });
    brush(ctx, [[-0.03 * S, -0.06 * S], [-0.03 * S, 0.06 * S]], 0.025 * S, [190, 64, 58], rand, { alpha: 0.5, layers: 2, start: 1 });
    brush(ctx, [[-0.24 * S, -0.075 * S], [0.18 * S, -0.08 * S]], 0.02 * S, [250, 252, 250], rand, { alpha: 0.45, layers: 2, start: 0.6 });
  } else {
    ctx.rotate(-0.2);
    const brim = ellipse(0, 0, 0.38 * S, 0.36 * S, 18);
    shadow(brim);
    wash(ctx, brim, [224, 192, 122], rand, { layers: 14, alpha: 0.1, spread: 0.05, edge: 0.7, grain: 0.03 });
    ctx.strokeStyle = "rgba(160,120,60,0.22)";
    ctx.lineWidth = 0.8;
    for (const k of [0.33, 0.29, 0.25]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, k * S, k * S * 0.95, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    wash(ctx, ellipse(0, 0, 0.2 * S, 0.19 * S, 14), [206, 168, 98], rand, { layers: 12, alpha: 0.12, spread: 0.05, edge: 0.6, grain: 0.03 });
    wash(ctx, ellipse(-0.06 * S, -0.06 * S, 0.1 * S, 0.08 * S, 10), [240, 220, 170], rand, { layers: 6, alpha: 0.1, spread: 0.2, edge: 0 });
    const outer = ellipse(0, 0, 0.225 * S, 0.215 * S, 24);
    const inner = ellipse(0, 0, 0.195 * S, 0.185 * S, 24).reverse();
    wash(ctx, [...outer, outer[0], inner[inner.length - 1], ...inner], [176, 58, 52], rand, { layers: 6, alpha: 0.2, spread: 0.01, edge: 0.4 });
    brush(ctx, [[0.16 * S, 0.14 * S], [0.25 * S, 0.27 * S]], 0.035 * S, [176, 58, 52], rand, { alpha: 0.4, layers: 2, start: 1 });
    brush(ctx, [[0.18 * S, 0.12 * S], [0.31 * S, 0.2 * S]], 0.035 * S, [176, 58, 52], rand, { alpha: 0.4, layers: 2, start: 1 });
  }
  ctx.restore();
}
