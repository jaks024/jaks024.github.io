import { type Layout, room, roomGradient } from "./scene";
import { type Pt, type RGB, type Rand, between, brush, ellipse, gauss, leaf, pick, seeded, shade, tracePath, wash } from "./paint";
import type { ThemeId } from "./themes";
import type { WaterSurface } from "./waterGL";

type Ctx = CanvasRenderingContext2D;

function sprite(w: number, h: number, dpr: number) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const ctx = c.getContext("2d")!;
  ctx.scale(dpr, dpr);
  return { c, ctx };
}

/* Koi ----------------------------------------------------------------------------- */

type Koi = { base: RGB; spots: RGB[]; head?: RGB };

const KOI: Koi[] = [
  { base: [246, 241, 232], spots: [[228, 92, 52]] }, // kohaku
  { base: [242, 150, 62], spots: [[250, 196, 112]] }, // orange
  { base: [246, 241, 232], spots: [[228, 92, 52], [44, 42, 48]] }, // sanke
  { base: [246, 241, 232], spots: [], head: [218, 62, 52] }, // tancho
  { base: [234, 196, 92], spots: [[246, 228, 168]] }, // gold
  { base: [64, 66, 74], spots: [[236, 132, 62]] }, // black and orange
];

// Half the body width at u, from the tail (0) to the nose (1).
function halfWidth(u: number, H: number) {
  if (u >= 0.6) return (H / 2) * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2));
  return (H / 2) * (0.16 + 0.84 * Math.sin(((u / 0.6) * Math.PI) / 2) ** 1.4);
}

type FishArt = {
  body: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  tail: HTMLCanvasElement;
  fin: HTMLCanvasElement;
  L: number;
  H: number;
  CH: number;
  T: number;
  F: number;
};

// A koi from above, facing +x, painted once. It is drawn in slices each frame to swim.
function fishArt(L: number, koi: Koi, dpr: number, rand: Rand): FishArt {
  const H = L * 0.3;
  const CH = H * 1.6;
  const cy = CH / 2;
  const outline: Pt[] = [];
  for (let i = 0; i <= 20; i++) outline.push([(i / 20) * L, cy - halfWidth(i / 20, H)]);
  for (let i = 20; i >= 0; i--) outline.push([(i / 20) * L, cy + halfWidth(i / 20, H)]);

  const body = sprite(L, CH, dpr);
  // A solid base first: the body is drawn in overlapping slices, and an opaque body
  // keeps the overlaps from showing as stripes.
  body.ctx.fillStyle = `rgb(${koi.base.join(",")})`;
  tracePath(body.ctx, outline);
  body.ctx.fill();
  wash(body.ctx, outline, shade(koi.base, 0.96), rand, { layers: 8, alpha: 0.12, spread: 0.02, edge: 0.6 });
  body.ctx.save();
  tracePath(body.ctx, outline);
  body.ctx.clip();
  const spots = koi.spots.length ? 2 + Math.floor(rand() * 3) : 0;
  for (let i = 0; i < spots; i++) {
    const x = between(rand, 0.18, 0.86) * L;
    const y = cy + gauss(rand) * H * 0.18;
    wash(body.ctx, ellipse(x, y, between(rand, 0.1, 0.2) * L, between(rand, 0.25, 0.45) * H, 10, gauss(rand) * 0.3), pick(rand, koi.spots), rand, {
      layers: 10,
      alpha: 0.17,
      spread: 0.2,
      edge: 0.4,
    });
  }
  if (koi.head) {
    wash(body.ctx, ellipse(0.8 * L, cy, 0.075 * L, 0.2 * H, 10), koi.head, rand, { layers: 10, alpha: 0.2, spread: 0.15, edge: 0.4 });
  }
  body.ctx.restore();
  brush(body.ctx, [[0.25 * L, cy], [0.8 * L, cy]], H * 0.12, shade(koi.base, 0.8), rand, { alpha: 0.1, layers: 2, start: 0.3 });
  body.ctx.fillStyle = "rgba(38,32,30,0.85)";
  for (const side of [-1, 1]) {
    body.ctx.beginPath();
    body.ctx.arc(0.89 * L, cy + side * halfWidth(0.89, H) * 0.72, H * 0.055, 0, Math.PI * 2);
    body.ctx.fill();
  }

  // Its shadow on the bottom of the pond.
  const shadow = sprite(L, CH, dpr);
  shadow.ctx.filter = `blur(${2.5 * dpr}px)`;
  shadow.ctx.fillStyle = "rgb(16,44,52)";
  tracePath(shadow.ctx, outline);
  shadow.ctx.fill();

  // Tail fin: attaches at the right edge of its canvas and fans out to the left.
  const T = H * 1.3;
  const tail = sprite(T, CH, dpr);
  const tailShape: Pt[] = [
    [T, cy - 0.07 * H],
    [T * 0.5, cy - 0.32 * H],
    [0, cy - 0.6 * H],
    [T * 0.16, cy - 0.18 * H],
    [T * 0.28, cy],
    [T * 0.16, cy + 0.18 * H],
    [0, cy + 0.6 * H],
    [T * 0.5, cy + 0.32 * H],
    [T, cy + 0.07 * H],
  ];
  wash(tail.ctx, tailShape, koi.base, rand, { layers: 8, alpha: 0.1, spread: 0.06, edge: 0.7 });
  for (const k of [-0.5, -0.25, 0.25, 0.5]) {
    brush(tail.ctx, [[T, cy], [T * 0.2, cy + k * H]], H * 0.03, shade(koi.base, 0.85), rand, { alpha: 0.12, layers: 1, start: 1 });
  }

  // Pectoral fin: root at (0.15F, 0.05F), fanning toward +y.
  const F = H * 0.75;
  const fin = sprite(F, F, dpr);
  const finShape: Pt[] = [
    [0.15 * F, 0.05 * F],
    [0.6 * F, 0.3 * F],
    [0.7 * F, 0.7 * F],
    [0.4 * F, 0.95 * F],
    [0.1 * F, 0.7 * F],
  ];
  wash(fin.ctx, finShape, koi.base, rand, { layers: 8, alpha: 0.11, spread: 0.08, edge: 0.7 });

  return { body: body.c, shadow: shadow.c, tail: tail.c, fin: fin.c, L, H, CH, T, F };
}

type Fish = {
  art: FishArt;
  x: number;
  y: number;
  a: number; // heading
  v: number; // speed, px/s
  cruise: number; // speed it settles to
  nextCruise: number;
  turn: number; // smoothed turn rate, rad/s
  phase: number; // body wave
  flap: number; // pectoral fins
  wander: number;
  depth: number; // 0 deep, 1 near the surface
};

/* Frogs --------------------------------------------------------------------------- */

// Brighter than the lily pads, so a frog stands out on one.
const FROG: RGB = [160, 190, 72];
const FROG_DARK: RGB = [92, 118, 44];
const FROG_LIGHT: RGB = [214, 222, 130];

type FrogArt = { sit: HTMLCanvasElement; jump: HTMLCanvasElement; F: number; size: number };

// A frog from above, facing up, sitting and mid-jump. The eyes are drawn live, to blink.
function frogArt(F: number, dpr: number, rand: Rand): FrogArt {
  const size = F * 2.6;
  const c = size / 2;
  const toes = (ctx: Ctx, x: number, y: number, dir: number) => {
    for (const k of [-0.5, 0, 0.5]) {
      const a = dir + k;
      brush(ctx, [[x, y], [x + Math.cos(a) * 0.16 * F, y + Math.sin(a) * 0.16 * F]], 0.045 * F, FROG_DARK, rand, {
        alpha: 0.4,
        layers: 1,
        start: 1,
      });
    }
  };
  const paintBody = (ctx: Ctx, long: number) => {
    wash(ctx, ellipse(c, c + 0.06 * F, 0.3 * F, 0.4 * F * long, 14), FROG, rand, { layers: 12, alpha: 0.17, spread: 0.08, edge: 0.8 });
    wash(ctx, ellipse(c, c - 0.26 * F, 0.26 * F, 0.2 * F, 12), FROG, rand, { layers: 10, alpha: 0.17, spread: 0.08, edge: 0.6 });
    for (let i = 0; i < 5; i++) {
      wash(ctx, ellipse(c + gauss(rand) * 0.12 * F, c + between(rand, -0.1, 0.35) * F, 0.05 * F, 0.045 * F, 8), FROG_DARK, rand, {
        layers: 6,
        alpha: 0.18,
        spread: 0.2,
        edge: 0.3,
      });
    }
    brush(ctx, [[c, c - 0.32 * F], [c, c + 0.36 * F]], 0.05 * F, FROG_LIGHT, rand, { alpha: 0.3, layers: 2, start: 0.6 });
  };

  const sit = sprite(size, size, dpr);
  for (const side of [-1, 1]) {
    wash(sit.ctx, ellipse(c + side * 0.3 * F, c + 0.26 * F, 0.13 * F, 0.3 * F, 10, side * -0.45), FROG_DARK, rand, {
      layers: 8,
      alpha: 0.18,
      spread: 0.12,
      edge: 0.6,
    });
    toes(sit.ctx, c + side * 0.42 * F, c + 0.02 * F, side > 0 ? -0.9 : -Math.PI + 0.9);
    brush(sit.ctx, [[c + side * 0.18 * F, c - 0.18 * F], [c + side * 0.34 * F, c - 0.36 * F]], 0.07 * F, FROG_DARK, rand, {
      alpha: 0.4,
      layers: 2,
      start: 1,
    });
    toes(sit.ctx, c + side * 0.34 * F, c - 0.36 * F, side > 0 ? -1.1 : -Math.PI + 1.1);
  }
  paintBody(sit.ctx, 1);

  const jump = sprite(size, size, dpr);
  for (const side of [-1, 1]) {
    brush(
      jump.ctx,
      [
        [c + side * 0.2 * F, c + 0.3 * F],
        [c + side * 0.4 * F, c + 0.7 * F],
        [c + side * 0.3 * F, c + 1.1 * F],
      ],
      0.12 * F,
      FROG_DARK,
      rand,
      { alpha: 0.4, layers: 2, start: 1 },
    );
    toes(jump.ctx, c + side * 0.3 * F, c + 1.1 * F, Math.PI / 2 + side * 0.3);
    brush(jump.ctx, [[c + side * 0.17 * F, c - 0.25 * F], [c + side * 0.3 * F, c - 0.66 * F]], 0.07 * F, FROG_DARK, rand, {
      alpha: 0.4,
      layers: 2,
      start: 1,
    });
    toes(jump.ctx, c + side * 0.3 * F, c - 0.66 * F, -Math.PI / 2 + side * 0.3);
  }
  paintBody(jump.ctx, 1.12);

  return { sit: sit.c, jump: jump.c, F, size };
}

type Frog = {
  art: FrogArt;
  pad: number;
  x: number;
  y: number;
  a: number;
  next: number; // time of its next hop
  hop: null | { fx: number; fy: number; tx: number; ty: number; t: number; dur: number; to: number };
  blinkAt: number;
  breath: number;
};

/* Leaves -------------------------------------------------------------------------- */

// A floating leaf. Each has an autumn look too; the extra ones only float in the fall.
type Leaf = {
  c: HTMLCanvasElement;
  fc: HTMLCanvasElement;
  extra: boolean;
  size: number;
  x: number;
  y: number;
  a: number;
  spin: number;
  vx: number;
  vy: number;
};

const LEAF_COLORS: RGB[] = [
  [196, 160, 70],
  [214, 120, 64],
  [240, 180, 196],
  [150, 170, 80],
];
const FALL_COLORS: RGB[] = [
  [214, 112, 48],
  [196, 70, 44],
  [228, 164, 64],
  [182, 90, 40],
];

type Firefly = { x: number; y: number; a: number; phase: number; speed: number };
// A snowflake drifts across, seen from above: it fades in as it falls into view and out
// as it lands, after `life` seconds.
type Flake = { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number };

// A soft snowflake, painted once.
function flakeArt(size: number, dpr: number) {
  const art = sprite(size, size, dpr);
  const g = art.ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(250,252,255,0.85)");
  g.addColorStop(1, "rgba(240,246,255,0)");
  art.ctx.fillStyle = g;
  art.ctx.fillRect(0, 0, size, size);
  return art.c;
}

// The soft glow of a firefly, painted once.
function glowArt(size: number, dpr: number) {
  const art = sprite(size, size, dpr);
  const g = art.ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,246,190,1)");
  g.addColorStop(0.12, "rgba(255,236,150,0.9)");
  g.addColorStop(0.4, "rgba(240,230,120,0.22)");
  g.addColorStop(1, "rgba(240,230,120,0)");
  art.ctx.fillStyle = g;
  art.ctx.fillRect(0, 0, size, size);
  return art.c;
}

/* The living pond ----------------------------------------------------------------- */

type Ripple = { x: number; y: number; size: number; t: number; life: number };

export class PondLife {
  private fish: Fish[] = [];
  private frogs: Frog[] = [];
  private leaves: Leaf[] = [];
  private ripples: Ripple[] = [];
  private pointer: Pt | null = null;
  private scatter: { x: number; y: number; until: number } | null = null;
  private raf = 0;
  private last = 0;
  private time = 0;
  private nextKiss = 2;
  private rand: Rand = seeded(Math.floor(Math.random() * 1e9));
  private water: WaterSurface | null = null;
  private flies: Firefly[] = [];
  private glow: HTMLCanvasElement;
  private flakes: Flake[] = [];
  private flake: HTMLCanvasElement;
  // How much it is night, fall and winter right now; they ease toward their targets.
  private night = 0;
  private fall = 0;
  private snow = 0;
  private want = { night: 0, fall: 0, snow: 0 };

  constructor(
    private l: Layout,
    private under: Ctx,
    private top: Ctx,
    dpr: number,
    private still: boolean,
  ) {
    const { s } = l;
    const rand = this.rand;

    const count = l.portrait ? 6 : 9;
    for (let i = 0; i < count; i++) {
      let x = l.w * 0.7;
      let y = l.h * 0.5;
      for (let k = 0; k < 50; k++) {
        x = between(rand, 0, l.w);
        y = between(rand, 0, l.h);
        if (room(l, x, y) > 90 * s) break;
      }
      const cruise = between(rand, 14, 36) * s;
      this.fish.push({
        art: fishArt(between(rand, 50, 76) * s, KOI[i % KOI.length], dpr, rand),
        x,
        y,
        a: rand() * Math.PI * 2,
        v: cruise,
        cruise,
        nextCruise: between(rand, 2, 8),
        turn: 0,
        phase: rand() * 10,
        flap: rand() * 10,
        wander: 0,
        depth: rand(),
      });
    }

    // Frogs start on the biggest pads, outside the info panel where they can be seen.
    const hidden = (p: { x: number; y: number }) => p.x < l.panel.x + l.panel.w && p.y > l.panel.y;
    const seats = l.pads
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => !p.flower)
      .sort((a, b) => Number(hidden(a.p)) - Number(hidden(b.p)) || b.p.r - a.p.r)
      .slice(0, l.portrait ? 2 : 3);
    for (const { p, i } of seats) {
      this.frogs.push({
        art: frogArt(30 * s, dpr, rand),
        pad: i,
        x: p.x,
        y: p.y,
        a: rand() * Math.PI * 2,
        next: between(rand, 4, 14),
        hop: null,
        blinkAt: between(rand, 1, 5),
        breath: rand() * 10,
      });
    }

    for (let i = 0; i < 14; i++) {
      const size = between(rand, 14, 20) * s;
      const paintLeaf = (color: RGB) => {
        const art = sprite(size, size, dpr);
        wash(art.ctx, leaf(size * 0.1, size / 2, size * 0.8, size * 0.42, 0, 8), color, rand, {
          layers: 8,
          alpha: 0.18,
          spread: 0.08,
          edge: 0.8,
        });
        return art.c;
      };
      const c = paintLeaf(LEAF_COLORS[i % 4]);
      const fc = paintLeaf(FALL_COLORS[i % 4]);
      let x = l.w * 0.7;
      let y = l.h * 0.5;
      for (let k = 0; k < 50; k++) {
        x = between(rand, 0, l.w);
        y = between(rand, 0, l.h);
        if (room(l, x, y) > 60 * s) break;
      }
      const a = rand() * Math.PI * 2;
      this.leaves.push({ c, fc, extra: i >= 4, size, x, y, a, spin: gauss(rand) * 0.15, vx: Math.cos(a) * 5 * s, vy: Math.sin(a) * 5 * s });
    }

    this.glow = glowArt(26 * s, dpr);
    for (let i = 0; i < (l.portrait ? 12 : 22); i++) {
      this.flies.push({ x: rand() * l.w, y: rand() * l.h, a: rand() * Math.PI * 2, phase: rand() * 10, speed: between(rand, 6, 16) * s });
    }

    this.flake = flakeArt(12 * s, dpr);
    for (let i = 0; i < (l.portrait ? 40 : 80); i++) {
      const f = this.newFlake();
      f.t = rand() * f.life; // already part way through their fall
      this.flakes.push(f);
    }
  }

  private newFlake(): Flake {
    const { rand, l } = this;
    const s = l.s;
    return {
      x: rand() * l.w,
      y: rand() * l.h,
      vx: between(rand, 10, 22) * s,
      vy: between(rand, 4, 12) * s,
      t: 0,
      life: between(rand, 3, 6),
      size: between(rand, 0.35, 1) * 12 * s,
    };
  }

  start() {
    if (this.still) {
      this.draw();
      return;
    }
    this.last = performance.now();
    const loop = (now: number) => {
      // At most 60 frames a second: the pond moves slowly, and screens that refresh 120 or
      // 144 times a second would otherwise draw it twice as often for nothing.
      if (now - this.last < 1000 / 60 - 2) {
        this.raf = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
      this.water?.frame(dt, this.time);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  // The WebGL water, when there is one. It shows ripples itself, so the painted rings stop.
  attach(water: WaterSurface | null) {
    this.water = water;
  }

  // Fireflies come out at night; extra leaves float in the fall; in winter snow falls and
  // the frogs are away.
  setTheme(theme: ThemeId) {
    this.want = { night: theme === "night" ? 1 : 0, fall: theme === "fall" ? 1 : 0, snow: theme === "winter" ? 1 : 0 };
    if (this.still) {
      this.night = this.want.night;
      this.fall = this.want.fall;
      this.snow = this.want.snow;
      this.draw();
    }
  }

  ripple(x: number, y: number, size: number) {
    if (this.still) return;
    const { s } = this.l;
    this.water?.disturb(x, y, Math.max(12 * s, size * 0.3), Math.min(2.4, 0.6 + size / (60 * s)));
    this.ripples.push({ x, y, size, t: this.time, life: 1.4 + size / (160 * this.l.s) });
    if (this.ripples.length > 30) this.ripples.shift();
  }

  move(x: number, y: number) {
    this.pointer = [x, y];
  }

  leave() {
    this.pointer = null;
  }

  // A tap on the water: a frog under it hops, otherwise the water ripples and fish dart off.
  tap(x: number, y: number) {
    const frog = this.snow < 0.5 && this.frogs.find((f) => !f.hop && Math.hypot(f.x - x, f.y - y) < f.art.F * 0.9);
    if (frog) {
      this.hop(frog);
      return;
    }
    this.ripple(x, y, 70 * this.l.s);
    this.scatter = { x, y, until: this.time + 1.4 };
  }

  // Where pad `i` is now: its rest, plus how far the ripples have pushed it.
  private padAt(i: number): [number, number] {
    const p = this.l.pads[i];
    const [dx, dy] = this.water?.padPush(i) ?? [0, 0];
    return [p.x + dx, p.y + dy];
  }

  private hop(f: Frog) {
    const { s, pads } = this.l;
    const taken = new Set(this.frogs.flatMap((o) => (o.hop ? [o.pad, o.hop.to] : [o.pad])));
    const options = pads
      .map((p, i) => ({ p, i, d: Math.hypot(p.x - f.x, p.y - f.y) }))
      .filter(({ p, i }) => !taken.has(i) && !p.flower)
      .sort((a, b) => a.d - b.d);
    if (!options.length) {
      f.next = this.time + 4;
      return;
    }
    const to = options[Math.floor(this.rand() * Math.min(3, options.length))];
    f.a = Math.atan2(to.p.y - f.y, to.p.x - f.x);
    f.hop = { fx: f.x, fy: f.y, tx: to.p.x, ty: to.p.y, t: 0, dur: 0.5 + to.d / (1100 * s), to: to.i };
    this.ripple(f.x, f.y, 26 * s);
  }

  private update(dt: number) {
    const { l, rand } = this;
    const { s } = l;
    this.time += dt;
    if (this.scatter && this.time > this.scatter.until) this.scatter = null;

    for (const f of this.fish) {
      f.wander = Math.max(-1.2, Math.min(1.2, f.wander * 0.995 + gauss(rand) * dt * 1.2));
      let dx = Math.cos(f.a + f.wander * 0.8);
      let dy = Math.sin(f.a + f.wander * 0.8);
      const space = room(l, f.x, f.y);
      if (space < 90 * s) {
        const [gx, gy] = roomGradient(l, f.x, f.y);
        const k = (1 - space / (90 * s)) * 4;
        dx += gx * k;
        dy += gy * k;
      }
      for (const o of this.fish) {
        if (o === f) continue;
        const dist = Math.hypot(f.x - o.x, f.y - o.y);
        if (dist > 0 && dist < 46 * s) {
          const k = (1 - dist / (46 * s)) * 1.5;
          dx += ((f.x - o.x) / dist) * k;
          dy += ((f.y - o.y) / dist) * k;
        }
      }
      let fleeing = false;
      const flee = (px: number, py: number, radius: number, strength: number) => {
        const dist = Math.hypot(f.x - px, f.y - py);
        if (dist > 0 && dist < radius) {
          const k = (1 - dist / radius) * strength;
          dx += ((f.x - px) / dist) * k;
          dy += ((f.y - py) / dist) * k;
          fleeing = true;
        }
      };
      if (this.pointer) flee(this.pointer[0], this.pointer[1], 110 * s, 3);
      if (this.scatter) flee(this.scatter.x, this.scatter.y, 240 * s, 5);

      const want = Math.atan2(dy, dx);
      const diff = Math.atan2(Math.sin(want - f.a), Math.cos(want - f.a));
      const max = (fleeing ? 4 : 1.3) * dt;
      const turn = Math.max(-max, Math.min(max, diff));
      f.a += turn;
      if (dt > 0) f.turn += (turn / dt - f.turn) * Math.min(1, dt * 6);

      if (this.time > f.nextCruise) {
        f.cruise = between(rand, rand() < 0.2 ? 4 : 14, 38) * s;
        f.nextCruise = this.time + between(rand, 3, 9);
      }
      const target = fleeing ? 150 * s : f.cruise;
      f.v += (target - f.v) * Math.min(1, dt * (fleeing ? 3 : 0.8));
      f.x += Math.cos(f.a) * f.v * dt;
      f.y += Math.sin(f.a) * f.v * dt;
      const after = room(l, f.x, f.y);
      if (after < 8 * s) {
        const [gx, gy] = roomGradient(l, f.x, f.y);
        f.x += gx * (8 * s - after);
        f.y += gy * (8 * s - after);
      }
      // A wake: the head pushes the water aside, more for fast fish near the surface.
      const pace = Math.min(1, f.v / (60 * s));
      if (this.water && pace > 0.1) {
        const reach = f.art.L * 0.35;
        const strength = pace * (0.3 + 0.7 * f.depth) * dt * 3;
        this.water.disturb(f.x + Math.cos(f.a) * reach, f.y + Math.sin(f.a) * reach, f.art.L * 0.2, strength);
      }
      f.phase += dt * (2.2 + f.v / (9 * s));
      f.flap += dt * (1.5 + f.v / (30 * s));
    }

    // Now and then a fish comes up and kisses the surface.
    if (this.time > this.nextKiss && this.fish.length) {
      const f = pick(rand, this.fish);
      this.ripple(f.x + Math.cos(f.a) * f.art.L * 0.45, f.y + Math.sin(f.a) * f.art.L * 0.45, 22 * s);
      this.nextKiss = this.time + between(rand, 2.5, 6);
    }

    for (const f of this.frogs) {
      f.breath += dt * 3;
      if (this.time > f.blinkAt + 0.14) f.blinkAt = this.time + between(rand, 2, 6);
      if (f.hop) {
        const h = f.hop;
        h.t = Math.min(1, h.t + dt / h.dur);
        // Aim at where the pad is now: the ripples may have pushed it.
        const [tx, ty] = this.padAt(h.to);
        f.x = h.fx + (tx - h.fx) * h.t;
        f.y = h.fy + (ty - h.fy) * h.t;
        if (h.t >= 1) {
          f.pad = h.to;
          f.hop = null;
          this.ripple(f.x, f.y, l.pads[h.to].r * 1.7);
          f.next = this.time + between(rand, 8, 20);
        }
      } else {
        // A sitting frog rides its pad.
        [f.x, f.y] = this.padAt(f.pad);
        if (this.time > f.next && this.snow < 0.5) this.hop(f);
      }
    }

    for (const lf of this.leaves) {
      const space = room(l, lf.x, lf.y);
      if (space < 50 * s) {
        const [gx, gy] = roomGradient(l, lf.x, lf.y);
        lf.vx += gx * dt * 10 * s;
        lf.vy += gy * dt * 10 * s;
      }
      lf.vx += gauss(rand) * dt * 2 * s;
      lf.vy += gauss(rand) * dt * 2 * s;
      const v = Math.hypot(lf.vx, lf.vy);
      const cap = 8 * s;
      if (v > cap) {
        lf.vx *= cap / v;
        lf.vy *= cap / v;
      }
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      lf.a += lf.spin * dt;
    }

    this.ripples = this.ripples.filter((r) => this.time - r.t < r.life);

    // Night, fall and winter ease in and out over about half a second, with the water's
    // crossfade.
    const ease = Math.min(1, dt * 4.5);
    this.night += (this.want.night - this.night) * ease;
    this.fall += (this.want.fall - this.fall) * ease;
    this.snow += (this.want.snow - this.snow) * ease;

    if (this.snow > 0.01) {
      for (let i = 0; i < this.flakes.length; i++) {
        const f = this.flakes[i];
        f.t += dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.t > f.life) this.flakes[i] = this.newFlake();
      }
    }

    if (this.night > 0.01) {
      for (const fl of this.flies) {
        fl.a += gauss(rand) * dt * 1.6;
        fl.x += Math.cos(fl.a) * fl.speed * dt;
        fl.y += Math.sin(fl.a) * fl.speed * dt;
        if (fl.x < 0 || fl.x > l.w || fl.y < 0 || fl.y > l.h) fl.a += Math.PI;
        fl.phase += dt;
      }
    }
  }

  private drawFish(ctx: Ctx, f: Fish, shadow: boolean) {
    const { L, H, CH, T, F } = f.art;
    const { s } = this.l;
    const x0 = -L * 0.55;
    ctx.save();
    if (shadow) {
      const d = (1.3 - f.depth) * 12 * s;
      ctx.translate(f.x + d * 0.6, f.y + d);
      ctx.rotate(f.a);
      ctx.globalAlpha = 0.18;
      ctx.drawImage(f.art.shadow, x0, -CH / 2, L, CH);
      ctx.restore();
      return;
    }
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a);
    const amp = H * (0.16 + Math.min(1, f.v / (70 * s)) * 0.22);
    const bend = Math.max(-2, Math.min(2, f.turn)) * 0.1 * L;
    const off = (u: number) => amp * Math.sin(f.phase - (1 - u) * 4.2) * (1 - u) ** 1.6 - bend * (1 - u) ** 2;

    // Fins go under the body.
    const s0 = off(0);
    const slope = Math.atan2(off(0.08) - s0, 0.08 * L);
    ctx.save();
    ctx.translate(x0 + 1, s0);
    ctx.rotate(slope * 1.4);
    ctx.drawImage(f.art.tail, -T, -CH / 2, T, CH);
    ctx.restore();
    const fu = 0.7;
    const flap = 0.35 + 0.3 * Math.sin(f.flap);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(x0 + fu * L, off(fu) + side * halfWidth(fu, H) * 0.85);
      ctx.scale(1, side);
      ctx.rotate(0.35 + flap);
      ctx.drawImage(f.art.fin, -0.15 * F, -0.05 * F, F, F);
      ctx.restore();
    }

    // The body in slices along a travelling wave, stronger toward the tail.
    const img = f.art.body;
    const N = 16;
    const sw = L / N;
    const px = img.width / L;
    for (let i = 0; i < N; i++) {
      const sx = i * sw * px;
      const swPx = Math.min(sw * px + 1, img.width - sx);
      ctx.drawImage(img, sx, 0, swPx, img.height, x0 + i * sw, off((i + 0.5) / N) - CH / 2, swPx / px, CH);
    }
    ctx.restore();
  }

  private drawFrog(ctx: Ctx, f: Frog) {
    const { F, size } = f.art;
    const { s } = this.l;
    const lift = f.hop ? Math.sin(Math.PI * f.hop.t) : 0;
    const img = f.hop && f.hop.t > 0.08 && f.hop.t < 0.92 ? f.art.jump : f.art.sit;

    ctx.save();
    ctx.translate(f.x + lift * 10 * s, f.y + lift * 14 * s);
    ctx.rotate(f.a + Math.PI / 2);
    ctx.fillStyle = `rgba(18,44,46,${0.22 - lift * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(0, 0.08 * F, 0.42 * F, 0.55 * F, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.a + Math.PI / 2);
    const k = 1 + lift * 0.35 + (f.hop ? 0 : Math.sin(f.breath) * 0.015);
    ctx.scale(k, k);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    const blink = this.time > f.blinkAt && this.time < f.blinkAt + 0.14;
    const r = 0.085 * F;
    for (const side of [-1, 1]) {
      const ex = side * 0.17 * F;
      const ey = -0.36 * F;
      ctx.fillStyle = `rgb(${FROG.join(",")})`;
      ctx.beginPath();
      ctx.arc(ex, ey, r * 1.3, 0, Math.PI * 2);
      ctx.fill();
      if (blink) continue;
      ctx.fillStyle = "rgb(216,214,152)";
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgb(30,30,24)";
      ctx.beginPath();
      ctx.arc(ex + side * r * 0.15, ey - r * 0.1, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.arc(ex - r * 0.2, ey - r * 0.35, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private draw() {
    const { w, h, s } = this.l;
    const u = this.under;
    u.clearRect(0, 0, w, h);
    for (const f of this.fish) this.drawFish(u, f, true);
    for (const f of this.fish) this.drawFish(u, f, false);
    for (const r of this.water ? [] : this.ripples) {
      const age = (this.time - r.t) / r.life;
      const rad = r.size * (0.15 + age);
      const a = (1 - age) ** 1.6 * 0.55;
      u.lineWidth = 1.4 * s;
      u.strokeStyle = `rgba(236,246,244,${a})`;
      u.beginPath();
      u.arc(r.x, r.y, rad, 0, Math.PI * 2);
      u.stroke();
      if (rad > r.size * 0.4) {
        u.strokeStyle = `rgba(236,246,244,${a * 0.55})`;
        u.beginPath();
        u.arc(r.x, r.y, rad * 0.62, 0, Math.PI * 2);
        u.stroke();
      }
    }

    const t = this.top;
    t.clearRect(0, 0, w, h);
    const { night, fall } = this;
    for (const lf of this.leaves) {
      const seen = lf.extra ? fall : 1;
      if (seen < 0.01) continue;
      t.save();
      t.translate(lf.x, lf.y);
      t.rotate(lf.a);
      t.globalAlpha = seen * (1 - fall);
      if (t.globalAlpha > 0.01) t.drawImage(lf.c, -lf.size / 2, -lf.size / 2, lf.size, lf.size);
      t.globalAlpha = seen * fall;
      if (t.globalAlpha > 0.01) t.drawImage(lf.fc, -lf.size / 2, -lf.size / 2, lf.size, lf.size);
      t.restore();
    }
    if (this.snow < 0.99) {
      t.globalAlpha = 1 - this.snow;
      for (const f of this.frogs) this.drawFrog(t, f);
      t.globalAlpha = 1;
    }

    // At night the frogs and leaves sit in the dark, and fireflies drift over everything.
    if (night > 0.01) {
      t.save();
      t.globalCompositeOperation = "source-atop";
      t.fillStyle = `rgba(8,16,34,${0.55 * night})`;
      t.fillRect(0, 0, w, h);
      t.restore();
      const g = 26 * s;
      for (const fl of this.flies) {
        const blink = Math.max(0, Math.sin(fl.phase * 1.3) * 0.6 + 0.4);
        if (blink < 0.02) continue;
        t.globalAlpha = night * blink;
        t.drawImage(this.glow, fl.x - g / 2, fl.y - g / 2, g, g);
      }
      t.globalAlpha = 1;
    }

    if (this.snow > 0.01) {
      for (const f of this.flakes) {
        t.globalAlpha = this.snow * Math.sin((Math.PI * f.t) / f.life) * 0.9;
        t.drawImage(this.flake, f.x - f.size / 2, f.y - f.size / 2, f.size, f.size);
      }
      t.globalAlpha = 1;
    }
  }
}
