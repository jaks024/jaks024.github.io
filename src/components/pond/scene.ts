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

export type Pad = { x: number; y: number; r: number; rot: number; flower: boolean };

export type Layout = {
  w: number;
  h: number;
  s: number; // scale of everything painted, from the screen size
  portrait: boolean;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  paper: { x: number; y: number; w: number; h: number }; // kept clear in the middle
  spots: { x: number; y: number }[]; // where the four objects float, in branch order
  objectSize: number;
  pads: Pad[];
};

// The pond is a superellipse: higher is squarer, so it fills more of the screen.
const EXP = 3;

export function pondDist(l: Layout, x: number, y: number) {
  return ((Math.abs(x - l.cx) / l.rx) ** EXP + (Math.abs(y - l.cy) / l.ry) ** EXP) ** (1 / EXP);
}

export function pondPoint(l: Layout, a: number, k = 1): Pt {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    l.cx + Math.sign(c) * Math.abs(c) ** (2 / EXP) * l.rx * k,
    l.cy + Math.sign(s) * Math.abs(s) ** (2 / EXP) * l.ry * k,
  ];
}

export function makeLayout(w: number, h: number): Layout {
  const s = Math.min(1.25, Math.max(0.6, Math.min(w, h) / 800));
  const portrait = w < h * 0.85;
  const pw = Math.min(380, w - 56);
  const ph = portrait ? 420 : 440; // about the card's real height
  const objectSize = 120 * s;
  // On a phone the objects float in the bands above and below the card.
  const band = Math.max(objectSize * 0.55, (h - ph) / 4);
  const spots = portrait
    ? [
        { x: 0.27 * w, y: band },
        { x: 0.74 * w, y: band + 12 * s },
        { x: 0.27 * w, y: h - band - 22 * s },
        { x: 0.73 * w, y: h - band - 12 * s },
      ]
    : [
        [0.2, 0.3],
        [0.8, 0.27],
        [0.21, 0.73],
        [0.79, 0.7],
      ].map(([fx, fy]) => ({ x: fx * w, y: fy * h }));
  const l: Layout = {
    w,
    h,
    s,
    portrait,
    cx: w / 2,
    cy: h / 2,
    rx: w / 2 - (portrait ? 12 : 40) * s,
    ry: h / 2 - (portrait ? 26 : 34) * s,
    paper: { x: w / 2 - pw / 2, y: h / 2 - ph / 2, w: pw, h: ph },
    spots,
    objectSize,
    pads: [],
  };

  // Lily pads in the open water, clear of the paper, the objects and each other.
  const rand = seeded(7);
  const want = portrait ? 7 : 10;
  for (let tries = 0; l.pads.length < want && tries < 1500; tries++) {
    const r = between(rand, 22, 40) * s;
    const x = between(rand, 0, w);
    const y = between(rand, 0, h);
    const m = r + 16 * s;
    const p = l.paper;
    if (pondDist(l, x, y) > 0.8) continue;
    if (x > p.x - m && x < p.x + p.w + m && y > p.y - m && y < p.y + p.h + m) continue;
    if (spots.some((o) => Math.hypot(o.x - x, o.y - y) < r + l.objectSize * 0.62)) continue;
    if (l.pads.some((o) => Math.hypot(o.x - x, o.y - y) < r + o.r + 14 * s)) continue;
    l.pads.push({ x, y, r, rot: rand() * Math.PI * 2, flower: false });
  }
  // A lotus on the two smallest pads. Frogs use the others.
  [...l.pads].sort((a, b) => a.r - b.r).slice(0, 2).forEach((p) => (p.flower = true));
  return l;
}

const PAPER: RGB = [243, 238, 227];
const SHORE: RGB[] = [
  [198, 178, 138],
  [176, 160, 118],
  [150, 162, 104],
  [128, 148, 92],
  [188, 170, 130],
];
const UNDER: RGB[] = [
  [70, 112, 84],
  [88, 120, 96],
  [120, 118, 100],
  [60, 98, 90],
];
const ROCK: RGB[] = [
  [146, 140, 128],
  [128, 132, 130],
  [160, 150, 132],
  [118, 116, 112],
];
const REED: RGB[] = [
  [96, 128, 60],
  [120, 146, 70],
  [80, 110, 58],
  [140, 150, 80],
];
const LEAFY: RGB[] = [
  [86, 132, 72],
  [104, 146, 78],
  [70, 116, 70],
];
const CANOPY: RGB[] = [
  [62, 98, 60],
  [80, 118, 66],
  [48, 82, 56],
  [96, 128, 70],
];
const SHADOW: RGB = [24, 54, 58];

// The bottom layer: paper, shore and water. Fish swim on top of it.
export function paintWater(ctx: CanvasRenderingContext2D, l: Layout) {
  const rand = seeded(11);
  const { w, h, s } = l;
  ctx.fillStyle = `rgb(${PAPER.join(",")})`;
  ctx.fillRect(0, 0, w, h);

  // Shore: earth and grass washes around the pond.
  for (let i = 0; i < 34; i++) {
    const [x, y] = pondPoint(l, rand() * Math.PI * 2, between(rand, 0.98, 1.3));
    const r = between(rand, 60, 150) * s;
    wash(ctx, ellipse(x, y, r, r * between(rand, 0.6, 1), 10, rand() * 3), pick(rand, SHORE), rand, {
      layers: 10,
      alpha: 0.06,
      spread: 0.25,
      edge: 0.2,
    });
  }

  // Water: pale and green at the shallow rim, deep blue in the middle.
  const rim = Array.from({ length: 56 }, (_, i) => pondPoint(l, (i / 56) * Math.PI * 2));
  wash(ctx, rim, [150, 186, 170], rand, { layers: 26, alpha: 0.06, spread: 0.08, edge: 0.9 });
  const depths: [number, RGB, number][] = [
    [0.86, [104, 156, 160], 0.05],
    [0.66, [70, 124, 142], 0.05],
    [0.42, [48, 96, 124], 0.045],
  ];
  for (const [k, c, a] of depths) {
    for (let j = 0; j < 2; j++) {
      const ox = gauss(rand) * l.rx * 0.06;
      const oy = gauss(rand) * l.ry * 0.06;
      wash(ctx, ellipse(l.cx + ox, l.cy + oy, l.rx * k, l.ry * k, 16, gauss(rand) * 0.1), c, rand, {
        layers: 16,
        alpha: a,
        spread: 0.12,
        edge: 0.15,
      });
    }
  }

  // Weeds and pebbles under the water near the rim.
  for (let i = 0; i < 46; i++) {
    const [x, y] = pondPoint(l, rand() * Math.PI * 2, between(rand, 0.8, 0.97));
    const r = between(rand, 8, 28) * s;
    wash(ctx, ellipse(x, y, r, r * between(rand, 0.5, 0.9), 9, rand() * 3), pick(rand, UNDER), rand, {
      layers: 8,
      alpha: 0.05,
      spread: 0.3,
      edge: 0.2,
    });
  }

  // Sky on the water.
  for (let i = 0; i < 7; i++) {
    const x = l.cx + between(rand, -0.7, 0.7) * l.rx;
    const y = l.cy + between(rand, -0.7, 0.7) * l.ry;
    const len = between(rand, 60, 150) * s;
    wash(ctx, ellipse(x, y, len, between(rand, 5, 13) * s, 12, -0.45 + gauss(rand) * 0.1), [236, 246, 242], rand, {
      layers: 10,
      alpha: 0.07,
      spread: 0.15,
      edge: 0,
    });
  }

  paperTexture(ctx, w, h, rand, 0.35);
}

// The surface layer: rocks, plants, lily pads and an overhanging tree. It covers the fish.
export function paintSurface(ctx: CanvasRenderingContext2D, l: Layout) {
  const rand = seeded(23);
  const { s } = l;

  const clusters = l.portrait ? 6 : 9;
  for (let k = 0; k < clusters; k++) {
    const a = (k / clusters) * Math.PI * 2 + between(rand, -0.25, 0.25);
    const [bx, by] = pondPoint(l, a, 1.02);
    const n = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      rock(ctx, bx + gauss(rand) * 24 * s, by + gauss(rand) * 20 * s, between(rand, 14, 42) * s, rand);
    }
    if (rand() < 0.75) {
      const [rx, ry] = pondPoint(l, a + between(rand, -0.12, 0.12), 1.04);
      reeds(ctx, rx, ry, s, rand);
    }
  }
  for (let k = 0; k < (l.portrait ? 3 : 5); k++) {
    const [x, y] = pondPoint(l, rand() * Math.PI * 2, 1.07);
    leafy(ctx, x, y, s, rand);
  }
  for (let k = 0; k < 44; k++) {
    const [x, y] = pondPoint(l, rand() * Math.PI * 2, between(rand, 1, 1.16));
    tuft(ctx, x, y, s, rand);
  }
  for (const p of l.pads) pad(ctx, p, s, rand);
  canopy(ctx, l, rand, [0, 0]);
  canopy(ctx, l, rand, [l.w, l.h]);
  paperTexture(ctx, l.w, l.h, rand, 0.18);
}

function rock(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rand: Rand) {
  const shape = ellipse(x, y, r, r * between(rand, 0.65, 0.9), 9, rand() * Math.PI);
  wash(ctx, shift(shape, r * 0.25, r * 0.32), SHADOW, rand, { layers: 8, alpha: 0.05, spread: 0.2, edge: 0 });
  const c = pick(rand, ROCK);
  wash(ctx, shape, c, rand, { layers: 16, alpha: 0.08, spread: 0.18, edge: 0.6, grain: 0.01 });
  wash(ctx, ellipse(x + r * 0.22, y + r * 0.22, r * 0.7, r * 0.5, 9, rand() * 3), shade(c, 0.75), rand, {
    layers: 8,
    alpha: 0.06,
    spread: 0.2,
    edge: 0,
  });
  wash(ctx, ellipse(x - r * 0.28, y - r * 0.3, r * 0.45, r * 0.3, 9, -0.6), [238, 234, 224], rand, {
    layers: 8,
    alpha: 0.07,
    spread: 0.2,
    edge: 0,
  });
  if (rand() < 0.4) {
    wash(ctx, ellipse(x - r * 0.1, y - r * 0.35, r * 0.35, r * 0.2, 9), [110, 140, 80], rand, {
      layers: 6,
      alpha: 0.07,
      spread: 0.3,
      edge: 0,
    });
  }
}

function reeds(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand) {
  const n = 7 + Math.floor(rand() * 8);
  const lean = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = lean + gauss(rand) * 0.6;
    const len = between(rand, 40, 95) * s;
    const end: Pt = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    const b = a + gauss(rand) * 0.3;
    const mid: Pt = [x + Math.cos(b) * len * 0.5, y + Math.sin(b) * len * 0.5];
    brush(ctx, quad([x, y], mid, end), between(rand, 2.5, 4.5) * s, pick(rand, REED), rand, {
      alpha: 0.35,
      layers: 3,
      start: 0.8,
    });
    if (rand() < 0.25) {
      wash(ctx, ellipse(x + Math.cos(a) * len * 0.8, y + Math.sin(a) * len * 0.8, 7 * s, 2.6 * s, 8, a), [120, 80, 50], rand, {
        layers: 6,
        alpha: 0.2,
        spread: 0.1,
        edge: 0.4,
      });
    }
  }
}

function leafy(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand) {
  const n = 7 + Math.floor(rand() * 4);
  const turn = rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + gauss(rand) * 0.15;
    const len = between(rand, 40, 75) * s;
    const c = pick(rand, LEAFY);
    wash(ctx, leaf(x, y, len, len * 0.42, a), c, rand, { layers: 10, alpha: 0.08, spread: 0.08, edge: 0.7 });
    brush(ctx, [[x, y], [x + Math.cos(a) * len * 0.85, y + Math.sin(a) * len * 0.85]], 1.6 * s, shade(c, 1.35), rand, {
      alpha: 0.3,
      layers: 1,
      start: 1,
    });
  }
}

function tuft(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rand: Rand) {
  const n = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + gauss(rand) * 0.9;
    const len = between(rand, 10, 24) * s;
    brush(ctx, [[x, y], [x + Math.cos(a) * len, y + Math.sin(a) * len]], 1.8 * s, pick(rand, REED), rand, {
      alpha: 0.4,
      layers: 1,
      start: 1,
    });
  }
}

function pad(ctx: CanvasRenderingContext2D, p: Pad, s: number, rand: Rand) {
  const { x, y, r, rot } = p;
  const notch = 0.28;
  const shape: Pt[] = [[x, y]];
  for (let i = 0; i <= 20; i++) {
    const a = rot + notch + (i / 20) * (Math.PI * 2 - notch * 2);
    shape.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  wash(ctx, shift(shape, 3 * s, 4 * s), SHADOW, rand, { layers: 6, alpha: 0.06, spread: 0.1, edge: 0 });
  const c = pick(rand, [
    [96, 140, 78],
    [108, 150, 82],
    [84, 128, 74],
  ] as const);
  wash(ctx, shape, c, rand, { layers: 14, alpha: 0.085, spread: 0.08, edge: 0.8, grain: 0.006 });
  wash(ctx, ellipse(x - r * 0.15, y - r * 0.15, r * 0.5, r * 0.45, 10), [150, 180, 100], rand, {
    layers: 8,
    alpha: 0.05,
    spread: 0.2,
    edge: 0,
  });
  for (let i = 1; i < 8; i++) {
    const a = rot + (i / 8) * Math.PI * 2;
    brush(ctx, [[x, y], [x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85]], 1.3 * s, [190, 210, 150], rand, {
      alpha: 0.3,
      layers: 1,
      start: 1,
    });
  }
  if (p.flower) lotus(ctx, x + r * 0.1, y - r * 0.05, r * 0.72, rand);
}

function lotus(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rand: Rand) {
  const turn = rand() * Math.PI;
  for (let i = 0; i < 10; i++) {
    const a = turn + (i / 10) * Math.PI * 2;
    wash(ctx, leaf(x, y, r, r * 0.42, a, 8), [234, 160, 180], rand, { layers: 8, alpha: 0.1, spread: 0.08, edge: 0.7 });
  }
  for (let i = 0; i < 6; i++) {
    const a = turn + 0.3 + (i / 6) * Math.PI * 2;
    wash(ctx, leaf(x, y, r * 0.6, r * 0.34, a, 8), [248, 212, 222], rand, { layers: 8, alpha: 0.12, spread: 0.08, edge: 0.5 });
  }
  wash(ctx, ellipse(x, y, r * 0.16, r * 0.16, 9), [236, 196, 90], rand, { layers: 8, alpha: 0.2, spread: 0.15, edge: 0.5 });
}

// A tree leaning in over one corner, with its shade on the water.
function canopy(ctx: CanvasRenderingContext2D, l: Layout, rand: Rand, [kx, ky]: Pt) {
  const { s } = l;
  const toward = Math.atan2(l.cy - ky, l.cx - kx);
  const reach = (l.portrait ? 130 : 210) * s;
  const blobs = Array.from({ length: 13 }, () => {
    const a = toward + gauss(rand) * 0.5;
    const d = between(rand, 0, reach);
    return { x: kx + Math.cos(a) * d, y: ky + Math.sin(a) * d, r: between(rand, 45, 100) * s };
  });
  for (const b of blobs) {
    wash(ctx, ellipse(b.x + 26 * s, b.y + 34 * s, b.r, b.r * 0.85, 10, rand() * 3), SHADOW, rand, {
      layers: 6,
      alpha: 0.035,
      spread: 0.25,
      edge: 0,
    });
  }
  for (const b of blobs) {
    wash(ctx, ellipse(b.x, b.y, b.r, b.r * 0.85, 10, rand() * 3), pick(rand, CANOPY), rand, {
      layers: 14,
      alpha: 0.065,
      spread: 0.28,
      edge: 0.5,
      grain: 0.002,
    });
  }
  for (const b of blobs.slice(0, 7)) {
    wash(ctx, ellipse(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.4, b.r * 0.3, 9), [170, 196, 120], rand, {
      layers: 6,
      alpha: 0.06,
      spread: 0.25,
      edge: 0,
    });
  }
}

// The floating objects, each painted in an S x S box around its center.
export function paintObject(ctx: CanvasRenderingContext2D, kind: PondObject, S: number) {
  const rand = seeded(kind.length * 97 + 5);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  const shadow = (poly: Pt[]) => wash(ctx, shift(poly, S * 0.04, S * 0.05), SHADOW, rand, { layers: 8, alpha: 0.07, spread: 0.12, edge: 0 });

  if (kind === "brush") {
    ctx.rotate(-0.6);
    // Paint bleeding into the water from the wet tip.
    wash(ctx, ellipse(S * 0.34, 0, S * 0.2, S * 0.14, 12), [214, 96, 120], rand, { layers: 14, alpha: 0.035, spread: 0.35, edge: 0.3 });
    wash(ctx, ellipse(S * 0.4, S * 0.05, S * 0.14, S * 0.1, 12), [90, 110, 190], rand, { layers: 10, alpha: 0.03, spread: 0.35, edge: 0.3 });
    const rod = (a: number, b: number, w0: number, w1: number): Pt[] => [
      [a * S, -w0 * S],
      [b * S, -w1 * S],
      [b * S, w1 * S],
      [a * S, w0 * S],
    ];
    const handle = rod(-0.42, 0.2, 0.022, 0.03);
    shadow(handle);
    wash(ctx, handle, [168, 100, 58], rand, { layers: 12, alpha: 0.14, spread: 0.04, edge: 0.7 });
    wash(ctx, rod(-0.43, -0.34, 0.022, 0.023), [150, 52, 46], rand, { layers: 8, alpha: 0.16, spread: 0.04, edge: 0.6 });
    wash(ctx, rod(0.2, 0.27, 0.031, 0.031), [176, 180, 184], rand, { layers: 10, alpha: 0.18, spread: 0.04, edge: 0.8 });
    const tip: Pt[] = [
      [0.27 * S, -0.032 * S],
      [0.36 * S, -0.028 * S],
      [0.43 * S, 0],
      [0.36 * S, 0.028 * S],
      [0.27 * S, 0.032 * S],
    ];
    wash(ctx, tip, [70, 52, 42], rand, { layers: 10, alpha: 0.15, spread: 0.06, edge: 0.6 });
    wash(ctx, [[0.35 * S, -0.028 * S], [0.43 * S, 0], [0.35 * S, 0.028 * S]], [206, 80, 104], rand, {
      layers: 8,
      alpha: 0.2,
      spread: 0.06,
      edge: 0.5,
    });
  } else if (kind === "boat") {
    ctx.rotate(0.35);
    const hull: Pt[] = [
      [-0.42 * S, 0],
      [-0.26 * S, -0.15 * S],
      [0.26 * S, -0.15 * S],
      [0.42 * S, 0],
      [0.26 * S, 0.15 * S],
      [-0.26 * S, 0.15 * S],
    ];
    shadow(hull);
    wash(ctx, hull, [248, 244, 233], rand, { layers: 12, alpha: 0.2, spread: 0.03, edge: 1 });
    wash(ctx, [[-0.26 * S, -0.15 * S], [0.26 * S, -0.15 * S], [0, -0.01 * S]], [222, 216, 198], rand, {
      layers: 8,
      alpha: 0.12,
      spread: 0.03,
      edge: 0.5,
    });
    wash(ctx, [[-0.42 * S, 0], [-0.26 * S, 0.15 * S], [-0.2 * S, 0.02 * S]], [228, 222, 206], rand, {
      layers: 6,
      alpha: 0.12,
      spread: 0.03,
      edge: 0.3,
    });
    brush(ctx, [[-0.3 * S, 0], [0.3 * S, 0]], 0.035 * S, [150, 140, 120], rand, { alpha: 0.35, layers: 2, start: 0.8 });
    brush(ctx, [[0, -0.01 * S], [-0.1 * S, 0.14 * S]], 0.012 * S, [170, 160, 140], rand, { alpha: 0.3, layers: 1, start: 1 });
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
