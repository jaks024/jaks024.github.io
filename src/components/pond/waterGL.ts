import { type Layout, type Roots, shoreDist, shoreSigned } from "./scene";
import type { Theme, ThemeId } from "./themes";
import { seeded } from "./paint";
import { rippleFar, rippleRadius, DROP } from "./intro";

// The water surface, drawn with WebGL. It takes the painted pond and the fish layer as
// textures and bends them with a height field: wind from a tiling noise texture, plus a
// ripple simulation (the 2D wave equation on a coarse grid) that clicks, fish and frogs
// disturb. Slopes facing the light are brightened, so the waves read as light on water.
// On top it lays the lily pads (drifting in the wind and pushed by the ripples), the rocks, and the
// plants. Plants swing back and forth from their roots: a bend field holds how far each
// point is from the nearest root, so tips move and roots stay put.
// Each theme is a "look": its own painted textures and colors. A new look is drawn over
// the old one with rising opacity, so the pond changes theme without a cut.

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uWater;
uniform sampler2D uGround;
uniform sampler2D uLife;
uniform sampler2D uRipple;
uniform sampler2D uNoise;
uniform sampler2D uField;
uniform sampler2D uPads;
uniform sampler2D uRocks;
uniform sampler2D uPlants;
uniform sampler2D uGrass;
uniform vec2 uSize;
uniform float uScale;
uniform vec2 uTexel;
uniform float uTime;
uniform vec2 uWind;
uniform vec3 uPaper;
uniform vec3 uFish;
uniform vec3 uLight;
uniform float uSheen;
uniform float uClouds;
uniform float uAlpha;
uniform float uPadMax;
uniform vec2 uCenter; // where the opening's drop lands, in px
uniform float uReveal; // how far its ripple has spread, in px
varying vec2 vUv;

void main() {
  // The opening: a ripple spreads out from where the drop landed and reveals the pond.
  // Its crest bends the picture a little as it passes.
  vec2 fromDrop = vUv * uSize - uCenter;
  float front = length(fromDrop) - uReveal;
  float crest = exp(-front * front / (1800.0 * uScale * uScale));
  vec2 uv = vUv - normalize(fromDrop + 0.001) * crest * 7.0 * uScale / uSize;
  // A wide, soft edge, like water soaking into paper.
  float shown = 1.0 - smoothstep(-160.0 * uScale, 30.0 * uScale, front);

  // R: tall plant bend, G: grass bend, A: distance from the painted shore, -60 px (on
  // land) to 60 px (in the water), the shore at 0.5.
  vec4 field = texture2D(uField, uv);
  vec2 px = uv * uSize;
  vec2 p = px / 240.0;

  // Gusts of wind drift across the water; the waves and the lily pads both feel them.
  float gust = texture2D(uNoise, p * 0.15 - uWind * uTime * 0.012).b;
  gust = 0.2 + 0.95 * smoothstep(0.35, 0.8, gust);

  // The waterline. The ground and the water are separate paintings; the water lies over
  // the ground wherever the water's level reaches. Near the shore the ripple texture
  // holds, per cell, how far up the bank the water reaches right now (G, px) and how wet
  // the ground still is (B); noise makes the line wavy at a finer scale than the grid.
  vec4 rip = texture2D(uRipple, uv);
  float sd = (field.a - 0.5) * 120.0; // px from the painted shore at scale 1
  float band = (1.0 - step(0.5, rip.a)) * (1.0 - step(58.0, abs(sd)));
  float level = band * (rip.g * 255.0 - 128.0) * 0.5;
  float wetness = band * rip.b;
  vec3 sw = texture2D(uNoise, px / (55.0 * uScale) - vec2(0.0, uTime * 0.015)).rgb;
  float depth = sd + level + (sw.g - 0.5) * 7.0 * band; // px of water here; > 0 is under water
  float cover = smoothstep(-2.5, 2.5, depth);

  // The ground, darker where it is wet: where the water is or has just been. Wet ground
  // is darkest right at the water and fades up the bank, in uneven patches.
  vec4 gp = texture2D(uGround, uv);
  vec3 ground = gp.rgb + uPaper * (1.0 - gp.a);
  float damp = wetness * (0.45 + 0.55 * exp(min(depth, 0.0) / 9.0)) * (0.6 + 0.4 * sw.b);
  ground *= 1.0 - 0.17 * max(damp, cover);
  vec3 col = ground;

  if (cover > 0.0) {
    // Ripples: the slope of the simulated height field.
    float l = texture2D(uRipple, uv - vec2(uTexel.x, 0.0)).r;
    float r = texture2D(uRipple, uv + vec2(uTexel.x, 0.0)).r;
    float u = texture2D(uRipple, uv - vec2(0.0, uTexel.y)).r;
    float d = texture2D(uRipple, uv + vec2(0.0, uTexel.y)).r;
    vec2 g = vec2(r - l, d - u) * 14.0;

    // Wind: two layers of small waves running downwind, stronger inside drifting gusts.
    vec2 n1 = texture2D(uNoise, p - uWind * uTime * 0.045).rg * 2.0 - 1.0;
    vec2 n2 = texture2D(uNoise, p * 2.7 - uWind * uTime * 0.11 + 0.37).rg * 2.0 - 1.0;
    g += (n1 * 0.55 + n2 * 0.45) * 0.4 * gust;
    g *= smoothstep(0.0, 10.0, depth); // the thin water at the edge lies flat

    // Ripples bend the water painting and the fish under them. The water is painted
    // past the shore, so the bend never shows an edge.
    vec2 off = g * 9.0 / uSize;
    vec4 paint = texture2D(uWater, uv + off);
    vec3 water = paint.rgb + uPaper * (1.0 - paint.a);
    vec4 life = texture2D(uLife, uv + off * 1.5);
    water = water * (1.0 - life.a) + life.rgb * uFish;

    // Wind-roughened water reflects more sky, so gusts show as drifting lighter patches.
    water += uLight * 0.92 * smoothstep(0.45, 1.15, gust) * 0.06 * uSheen;
    float lit = dot(g, vec2(-0.6, -0.8));
    water += uLight * (lit * 0.09 + smoothstep(0.2, 0.6, lit) * 0.14);

    // Shallow water shows the ground through it, and the paint pools a little darker
    // along the water's edge, the way a watercolor wash dries.
    water = mix(water, mix(water, ground, 0.55), 1.0 - smoothstep(0.0, 22.0, depth));
    water *= 1.0 - 0.06 * exp(-max(depth, 0.0) / 6.0) * smoothstep(0.25, 0.75, sw.r);
    col = mix(ground, water, cover);
  }

  if (band > 0.0) {
    vec3 sn = texture2D(uNoise, px / (90.0 * uScale) + vec2(uTime * 0.008, 0.0)).rgb;
    vec3 so = texture2D(uNoise, px / (170.0 * uScale) + 0.43).rgb;
    float bits = smoothstep(0.3, 0.7, texture2D(uNoise, px / (26.0 * uScale) + uTime * 0.02).b);

    // Waves rolling in toward the waterline and fading as they reach it. Their spacing
    // wobbles and they come in patches, so they never read as even rings.
    float lane = depth / (11.0 + 7.0 * so.g) + uTime * (0.55 + 0.3 * so.r) + sw.r * 2.6 + sn.b * 1.4;
    float roll = exp(-pow((fract(lane) - 0.5) * 5.0, 2.0));
    roll *= (1.0 - smoothstep(6.0, 40.0 + 14.0 * sw.g, depth)) * smoothstep(0.0, 6.0, depth);
    roll *= smoothstep(0.35, 0.75, sw.b);
    col += uLight * roll * 0.08;

    // A soft, broken line of foam along the waterline, tinted like the water; more of it
    // while the water is running up the bank.
    float foam = exp(-pow(depth / 5.0, 2.0)) * (0.4 + 0.6 * clamp(level / 12.0, 0.0, 1.0));
    col = mix(col, col * 0.6 + uLight * 0.45, foam * 0.32 * (0.25 + 0.75 * bits));
  }

  // Lily pads bob back and forth downwind. Ripples push each pad as a whole: around each
  // pad, the ripple texture's G and B hold how far it has been pushed, and A marks the
  // area it can move over. This runs on land too, for pads close to the shore.
  if (rip.a > 0.0) {
    vec2 drift = texture2D(uNoise, p * 0.08 - uWind * uTime * 0.006).rg * 2.0 - 1.0;
    float bob = sin(uTime * 0.9 + drift.x * 4.0);
    vec2 pushed = (rip.gb * 255.0 - 128.0) / 127.0 * uPadMax;
    vec2 padOff = (uWind * (gust * 1.2 + bob * 2.2) + drift * 1.5) * uScale + pushed;
    vec4 pads = texture2D(uPads, uv - padOff / uSize);
    col = col * (1.0 - pads.a) + pads.rgb;
  }

  vec4 rocks = texture2D(uRocks, uv);
  col = col * (1.0 - rocks.a) + rocks.rgb;

  // Plants swing back and forth downwind from their roots. Gusts roll across as waves,
  // so neighbouring plants swing a little out of step; grass swings faster and shorter.
  // Far from every root there is nothing to swing.
  if (min(field.r, field.g) < 0.999) {
    vec2 q = px / 200.0;
    float landGust = smoothstep(0.25, 0.85, texture2D(uNoise, q * 0.18 - uWind * uTime * 0.035).b);
    vec2 jitter = texture2D(uNoise, q * 0.6 + vec2(0.31, 0.17)).rg * 2.0 - 1.0;
    float wave = dot(px, uWind) / (260.0 * uScale) * 6.2831;
    vec2 side = vec2(-uWind.y, uWind.x);

    float swingT = sin(uTime * 1.7 - wave + jitter.x * 1.2);
    vec2 bendT = uWind * (0.35 + 0.5 * landGust + (0.45 + 0.6 * landGust) * swingT)
      + side * 0.25 * sin(uTime * 1.1 + jitter.y * 3.0);
    vec4 plants = texture2D(uPlants, uv - bendT * field.r * 17.0 * uScale / uSize);

    float swingS = sin(uTime * 3.3 - wave * 1.4 + jitter.y * 2.0);
    vec2 bendS = uWind * (0.3 + 0.4 * landGust + (0.55 + 0.5 * landGust) * swingS) + side * 0.2 * jitter.x;
    vec4 grass = texture2D(uGrass, uv - bendS * field.g * 6.5 * uScale / uSize);

    col = col * (1.0 - grass.a) + grass.rgb;
    col = col * (1.0 - plants.a) + plants.rgb;
  }

  // Cloud shadows: big soft patches drifting downwind. The sky clears and clouds over
  // again on a two-minute cycle, so the shadows come and go.
  vec2 cp = (px - uWind * uTime * 24.0 * uScale) / (950.0 * uScale);
  float cloud = texture2D(uNoise, cp + 0.13).b * 0.7 + texture2D(uNoise, cp * 2.3 + 0.61).b * 0.3;
  float clear = 0.7 + 0.24 * (0.5 + 0.5 * sin(uTime * 0.052 - 1.2));
  float shade = min(1.0, smoothstep(clear, clear + 0.1, cloud) * uClouds);
  col *= mix(vec3(1.0), vec3(0.66, 0.71, 0.82), shade * 0.9);

  col = mix(uPaper, col, shown) + uLight * crest * 0.05;
  gl_FragColor = vec4(col, uAlpha);
}`;

const CELL = 6; // about this many px per ripple cell
const SHORE_REACH = 60; // px (at scale 1) either side of the shore that the waves work over

// Smooth value noise, 0 to 1, varying over about `size` px.
function smoothNoise(seed: number, size: number) {
  const rand = seeded(seed);
  const N = 64;
  const grid = Float32Array.from({ length: N * N }, () => rand());
  const at = (i: number, j: number) => grid[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  return (x: number, y: number) => {
    const fx = x / size;
    const fy = y / size;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = (fx - i) * (fx - i) * (3 - 2 * (fx - i));
    const v = (fy - j) * (fy - j) * (3 - 2 * (fy - j));
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return a + (b - a) * v;
  };
}

// How far each land cell is from the nearest water cell, in px: a two-pass chamfer
// distance over the grid. Water cells are 0.
function landDistance(W: number, H: number, cw: number, ch: number, isWater: (i: number, j: number) => boolean) {
  const d = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) d[j * W + i] = isWater(i, j) ? 0 : Infinity;
  const dg = Math.hypot(cw, ch);
  const relax = (k: number, i: number, j: number, di: number, dj: number, cost: number) => {
    const ni = i + di;
    const nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= W || nj >= H) return;
    const v = d[nj * W + ni] + cost;
    if (v < d[k]) d[k] = v;
  };
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      relax(k, i, j, -1, 0, cw);
      relax(k, i, j, 0, -1, ch);
      relax(k, i, j, -1, -1, dg);
      relax(k, i, j, 1, -1, dg);
    }
  }
  for (let j = H - 1; j >= 0; j--) {
    for (let i = W - 1; i >= 0; i--) {
      const k = j * W + i;
      relax(k, i, j, 1, 0, cw);
      relax(k, i, j, 0, 1, ch);
      relax(k, i, j, 1, 1, dg);
      relax(k, i, j, -1, 1, dg);
    }
  }
  return d;
}
const STEP = 1 / 30; // the ripples advance at a fixed 30 steps a second
const DAMP = 0.982;
const SCALE = 40; // height to byte
// Lily pads float on the ripples: a ring's front pushes them away from where it
// started, and their stems pull them back, so they sway and settle again.
const PAD_PUSH = 22000; // px/s² for a slope of 1 height unit per px
const PAD_SPRING = 10; // stem stiffness, 1/s²
const PAD_DAMP = 2; // 1/s
const PAD_MAX = 16; // px (at scale 1) a pad can be pushed from its rest

// A tiling noise texture: the slope of fractal value noise in RG, slow gust noise in B.
function noiseTexture(size: number) {
  const rand = seeded(5);
  const lattice = (period: number) => {
    const g = Float32Array.from({ length: period * period }, () => rand());
    return (x: number, y: number) => {
      const fx = (x / size) * period;
      const fy = (y / size) * period;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const at = (i: number, j: number) => g[((j + period) % period) * period + ((i + period) % period)];
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      return a + (b - a) * sy;
    };
  };
  const octaves = [
    [lattice(8), 0.55],
    [lattice(16), 0.3],
    [lattice(32), 0.15],
  ] as const;
  const gusts = lattice(4);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) h[y * size + x] = octaves.reduce((sum, [n, w]) => sum + n(x, y) * w, 0);
  }
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const slopes = new Float32Array(size * size * 2);
  let max = 1e-6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 2;
      slopes[k] = at(x + 1, y) - at(x - 1, y);
      slopes[k + 1] = at(x, y + 1) - at(x, y - 1);
      max = Math.max(max, Math.abs(slopes[k]), Math.abs(slopes[k + 1]));
    }
  }
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = 128 + Math.round((slopes[i * 2] / max) * 127);
    out[i * 4 + 1] = 128 + Math.round((slopes[i * 2 + 1] / max) * 127);
    out[i * 4 + 2] = Math.round(gusts(i % size, Math.floor(i / size)) * 255);
    out[i * 4 + 3] = 255;
  }
  return out;
}

// The 2D canvases the water is drawn from.
// The painted layers of the first look (canvases or bitmaps), and the canvas the fish are
// drawn on, uploaded every frame.
export type Layers = Record<LookLayer, HTMLCanvasElement | ImageBitmap> & { life: HTMLCanvasElement };

const TALL_REACH = 100; // px (at scale 1) from a root where a tall plant bends fully
const SHORT_REACH = 18;

// How far each grid cell is from the nearest root, scaled so 1 is a full bend.
function bendField(W: number, H: number, cw: number, ch: number, roots: [number, number, number][], reach: number) {
  const out = new Float32Array(W * H).fill(1);
  for (const [x, y, weight] of roots) {
    const r = reach / weight;
    for (let j = Math.max(0, Math.floor((y - r) / ch)); j < Math.min(H, Math.ceil((y + r) / ch)); j++) {
      for (let i = Math.max(0, Math.floor((x - r) / cw)); i < Math.min(W, Math.ceil((x + r) / cw)); i++) {
        const d = (Math.hypot((i + 0.5) * cw - x, (j + 0.5) * ch - y) * weight) / reach;
        if (d < out[j * W + i]) out[j * W + i] = d;
      }
    }
  }
  return out;
}

// The painted layers of a look, and the texture units they use.
const LOOK_UNITS = [
  [0, "uWater", "painting"],
  [9, "uGround", "ground"],
  [5, "uPads", "pads"],
  [6, "uRocks", "rocks"],
  [7, "uPlants", "plants"],
  [8, "uGrass", "grass"],
] as const;

type Look = { tex: WebGLTexture[]; theme: Theme; from: number; fade: number };
export type LookLayer = (typeof LOOK_UNITS)[number][2];

export class WaterSurface {
  private life: HTMLCanvasElement;
  private W: number;
  private H: number;
  private cw: number; // exact cell size, so the grid spans the screen
  private ch: number;
  private cur: Float32Array;
  private prev: Float32Array;
  private land: Uint8Array;
  private bytes: Uint8Array;
  private acc = 0;
  private dirty = true;
  private textures: WebGLTexture[] = [];
  private program: WebGLProgram;
  private buffer: WebGLBuffer;
  private uTime: WebGLUniformLocation | null;
  private uWind: WebGLUniformLocation | null;
  private uAlpha: WebGLUniformLocation | null;
  private looks: Look[] = []; // the base look first, then any fading in over it
  // Every theme's painted layers, kept on the graphics chip once uploaded, so a theme
  // change only has to fade. Uploaded a layer at a time with `keepLayer`.
  private kept = new Map<ThemeId, { theme: Theme; tex: (WebGLTexture | null)[] }>();
  private pads: { x: number; y: number; r: number; cells: Int32Array }[];
  private padShift: Float32Array; // px each pad has been pushed from its rest, x then y
  private padVel: Float32Array;
  private padMax: number;
  private locs = new Map<string, WebGLUniformLocation | null>();
  private time = 0;
  private born = -1; // the time of the first frame, when the opening starts
  private static opened = false; // the opening plays once, not again after a resize
  // The waterline, per cell along the shore. See `moveShore`.
  private shore: Int32Array; // the cells
  private bank: Float32Array; // how far up the bank each is, px at scale 1 (below 0: in the water)
  private shoreFrom: Int32Array; // the water cell each reads the ripples from
  private tide: Float32Array; // per cell: wave timing, reach and breathing, 7 values each
  private surge: Float32Array; // how hard the ripples just hit there, 0 to 1
  private level: Float32Array; // how far up the bank the water reaches now, px at scale 1
  private wet: Float32Array; // how wet the ground is, 0 to 1
  private clock = 0;
  private splashed = false;
  private size: [number, number];
  private scale: number;

  // Returns null where WebGL is missing or too small for the painting.
  static create(canvas: HTMLCanvasElement, l: Layout, layers: Layers, roots: Roots, theme: Theme, dpr: number) {
    try {
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
      if (!gl) return null;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      if (layers.painting.width > max || layers.painting.height > max) return null;
      if ((gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) as number) < 10) return null;
      return new WaterSurface(gl, canvas, l, layers, roots, theme, dpr);
    } catch {
      return null;
    }
  }

  private constructor(
    private gl: WebGLRenderingContext,
    canvas: HTMLCanvasElement,
    l: Layout,
    { painting, ground, life, pads, rocks, plants, grass }: Layers,
    roots: Roots,
    theme: Theme,
    dpr: number,
  ) {
    this.life = life;
    this.size = [l.w, l.h];
    this.scale = l.s;
    // The water is soft, so it renders at no more than 1.5 pixels per CSS pixel: on
    // 2x screens that is about half the pixels to shade, for no visible loss.
    const res = Math.min(dpr, 1.5);
    canvas.width = Math.round(l.w * res);
    canvas.height = Math.round(l.h * res);
    canvas.style.width = `${l.w}px`;
    canvas.style.height = `${l.h}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);

    const shader = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
      return sh;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    gl.useProgram(program);
    this.program = program;

    this.buffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    // The ripple grid, with land cells held still.
    this.W = Math.ceil(l.w / CELL);
    this.H = Math.ceil(l.h / CELL);
    this.cw = l.w / this.W;
    this.ch = l.h / this.H;
    this.cur = new Float32Array(this.W * this.H);
    this.prev = new Float32Array(this.W * this.H);
    // R holds the ripple height; G and B the push of the lily pad over each cell; A marks
    // the cells some pad can move over.
    this.bytes = new Uint8Array(this.W * this.H * 4).fill(128);
    for (let k = 0; k < this.bytes.length; k += 4) {
      this.bytes[k + 2] = 0; // B: no wet ground (pads overwrite it with their push)
      this.bytes[k + 3] = 0;
    }
    this.padMax = PAD_MAX * l.s;
    this.padShift = new Float32Array(l.pads.length * 2);
    this.padVel = new Float32Array(l.pads.length * 2);
    // Each pad owns the cells it can move over, with a margin so the texture's smoothing
    // never reaches the pad itself. Where two pads could reach the same cell, it goes to
    // the pad whose edge is nearer, so no part of a pad moves with its neighbour.
    const owner = new Int32Array(this.W * this.H).fill(-1);
    const gap = new Float32Array(this.W * this.H).fill(Infinity);
    l.pads.forEach((p, n) => {
      const reach = p.r + this.padMax + CELL * 2.5;
      for (let j = Math.max(0, Math.floor((p.y - reach) / this.ch)); j <= Math.min(this.H - 1, Math.ceil((p.y + reach) / this.ch)); j++) {
        for (let i = Math.max(0, Math.floor((p.x - reach) / this.cw)); i <= Math.min(this.W - 1, Math.ceil((p.x + reach) / this.cw)); i++) {
          const d = Math.hypot((i + 0.5) * this.cw - p.x, (j + 0.5) * this.ch - p.y);
          const k = j * this.W + i;
          if (d < reach && d - p.r < gap[k]) {
            gap[k] = d - p.r;
            owner[k] = n;
          }
        }
      }
    });
    const owned: number[][] = l.pads.map(() => []);
    owner.forEach((n, k) => n >= 0 && owned[n].push(k));
    this.pads = l.pads.map((p, n) => ({ x: p.x, y: p.y, r: p.r, cells: Int32Array.from(owned[n]) }));
    for (const p of this.pads) for (const k of p.cells) this.bytes[k * 4 + 3] = 255;
    // Land cells hold still. The field packs the two bend fields, the water mask, which is
    // 0 on land and rises to 1 a little way into the water, and in A the distance from the
    // shore, out into the water and in onto the land, for the waves that wash up on it.
    this.land = new Uint8Array(this.W * this.H);
    const tall = bendField(this.W, this.H, this.cw, this.ch, roots.tall, TALL_REACH * l.s);
    const short = bendField(this.W, this.H, this.cw, this.ch, roots.short.map(([x, y]) => [x, y, 1]), SHORT_REACH * l.s);
    const field = new Uint8Array(this.W * this.H * 4);
    const inland = landDistance(this.W, this.H, this.cw, this.ch, (i, j) => shoreDist(l, (i + 0.5) * this.cw, (j + 0.5) * this.ch) > 0);
    // Near the shore, the exact signed distance to the shore line (+ water, - land): the
    // waterline is drawn from it, so it must follow the curve, not the coarse grid.
    const signed = new Float32Array(this.W * this.H);
    for (let j = 0; j < this.H; j++) {
      for (let i = 0; i < this.W; i++) {
        const k = j * this.W + i;
        const x = (i + 0.5) * this.cw;
        const y = (j + 0.5) * this.ch;
        const d = shoreDist(l, x, y);
        signed[k] = d > 90 * l.s ? d : d === 0 && inland[k] > 90 * l.s ? -inland[k] : shoreSigned(l, x, y);
      }
    }
    for (let j = 0; j < this.H; j++) {
      for (let i = 0; i < this.W; i++) {
        const k = j * this.W + i;
        const d = shoreDist(l, (i + 0.5) * this.cw, (j + 0.5) * this.ch);
        const edge = i === 0 || j === 0 || i === this.W - 1 || j === this.H - 1;
        this.land[k] = edge || d === 0 ? 1 : 0;
        field[k * 4] = Math.round(tall[k] * 255);
        field[k * 4 + 1] = Math.round(short[k] * 255);
        field[k * 4 + 2] = Math.round(Math.min(1, d / (16 * l.s)) * 255);
        // Signed: water out to +REACH, land in to -REACH, the shore at the middle.
        field[k * 4 + 3] = Math.round((0.5 + 0.5 * Math.max(-1, Math.min(1, signed[k] / (SHORE_REACH * l.s)))) * 255);
      }
    }

    // The shore: cells from a little way out in the water to a little way up the bank,
    // except under lily pads. Each has its own wave timing and reach, smooth along the
    // shore, and reads the ripples from a water cell a little way out.
    const band: number[] = [];
    const banks: number[] = [];
    const from: number[] = [];
    const tide: number[] = [];
    const noise = smoothNoise(23, 170 * l.s);
    for (let j = 0; j < this.H; j++) {
      for (let i = 0; i < this.W; i++) {
        const k = j * this.W + i;
        const x = (i + 0.5) * this.cw;
        const y = (j + 0.5) * this.ch;
        const up = -signed[k] / l.s;
        if (this.bytes[k * 4 + 3] === 255 || up < -18 || up > 46) continue;
        let best = -1;
        let bestD = Infinity;
        for (let dj = -10; dj <= 10; dj++) {
          for (let di = -10; di <= 10; di++) {
            const ni = i + di;
            const nj = j + dj;
            if (ni < 1 || nj < 1 || ni >= this.W - 1 || nj >= this.H - 1) continue;
            const nd = shoreDist(l, (ni + 0.5) * this.cw, (nj + 0.5) * this.ch);
            const far = Math.hypot(di * this.cw, dj * this.ch);
            if (nd >= 10 * l.s && nd <= 24 * l.s && far < bestD) {
              bestD = far;
              best = nj * this.W + ni;
            }
          }
        }
        band.push(k);
        banks.push(up);
        from.push(best);
        const n = (o: number) => noise(x + o * 977, y - o * 613);
        tide.push(
          n(1) * 3 + n(2) * 2, // first set of waves: timing
          5 + 12 * n(3), // and reach up the bank
          n(4) * 3 + 0.5, // second set: timing
          3 + 9 * n(5), // and reach
          n(6) * 9, // breathing: phase
          0.5 + 0.5 * n(7), // and depth
          14 + 16 * n(3), // how far a ripple surge reaches
        );
      }
    }
    this.shore = Int32Array.from(band);
    this.bank = Float32Array.from(banks);
    this.shoreFrom = Int32Array.from(from);
    this.tide = Float32Array.from(tide);
    this.surge = new Float32Array(band.length);
    this.level = new Float32Array(band.length);
    this.wet = new Float32Array(band.length);

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const texture = (unit: number, name: string, repeat = false) => {
      const t = gl.createTexture()!;
      this.textures.push(t);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
      return t;
    };
    for (const [unit, name] of LOOK_UNITS) gl.uniform1i(gl.getUniformLocation(program, name), unit);
    texture(1, "uLife");
    texture(2, "uRipple");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.bytes);
    texture(3, "uNoise", true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTexture(128));
    texture(4, "uField");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, field);

    gl.uniform2f(gl.getUniformLocation(program, "uSize"), l.w, l.h);
    gl.uniform1f(gl.getUniformLocation(program, "uScale"), l.s);
    gl.uniform2f(gl.getUniformLocation(program, "uTexel"), 1 / this.W, 1 / this.H);
    gl.uniform1f(gl.getUniformLocation(program, "uPadMax"), this.padMax);
    this.uTime = gl.getUniformLocation(program, "uTime");
    this.uWind = gl.getUniformLocation(program, "uWind");
    this.uAlpha = gl.getUniformLocation(program, "uAlpha");
    // Later looks are blended over the earlier ones.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const first = { painting, ground, pads, rocks, plants, grass };
    for (const [, , key] of LOOK_UNITS) this.keepLayer(theme, key, first[key]);
    this.show(theme.id, 0);
    // Draw once now: an empty WebGL canvas is black, and would flash before the first frame.
    this.frame(0, 0);
  }

  // Starts fading in a new look, painted on the given layers, over `fade` seconds. The
  // layers are uploaded now, so they can be painted over for the next theme. Bitmaps
  // made with premultiplied alpha upload without stalling the page; canvases can stall.
  // Uploads one painted layer of a theme and keeps it.
  keepLayer(theme: Theme, key: LookLayer, source: HTMLCanvasElement | ImageBitmap) {
    const { gl } = this;
    let entry = this.kept.get(theme.id);
    if (!entry) this.kept.set(theme.id, (entry = { theme, tex: LOOK_UNITS.map(() => null) }));
    const i = LOOK_UNITS.findIndex(([, , k]) => k === key);
    const t = entry.tex[i] ?? gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + LOOK_UNITS[i][0]);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    entry.tex[i] = t;
  }

  // Whether every layer of a theme has been uploaded.
  has(id: ThemeId) {
    return this.kept.get(id)?.tex.every(Boolean) ?? false;
  }

  // Fades a kept theme in over `fade` seconds.
  show(id: ThemeId, fade: number) {
    const entry = this.kept.get(id);
    if (!entry || !this.has(id) || this.looks.at(-1)?.theme.id === id) return;
    this.looks.push({ tex: entry.tex as WebGLTexture[], theme: entry.theme, from: this.time, fade });
  }

  private loc(name: string) {
    if (!this.locs.has(name)) this.locs.set(name, this.gl.getUniformLocation(this.program, name));
    return this.locs.get(name)!;
  }

  private draw(look: Look, alpha: number) {
    const { gl } = this;
    LOOK_UNITS.forEach(([unit], i) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, look.tex[i]);
    });
    const t = look.theme;
    const rgb = (name: string, [r, g, b]: readonly number[]) => gl.uniform3f(this.loc(name), r / 255, g / 255, b / 255);
    rgb("uPaper", t.paper);
    rgb("uFish", t.fish);
    rgb("uLight", t.light);
    gl.uniform1f(this.loc("uSheen"), t.sheen);
    gl.uniform1f(this.loc("uClouds"), t.clouds);
    gl.uniform1f(this.uAlpha, alpha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // Pushes the water down in a cone around (x, y); it springs back as rings.
  disturb(x: number, y: number, radius: number, strength: number) {
    const r = Math.max(1.5, radius / this.cw);
    const cx = x / this.cw - 0.5;
    const cy = y / this.ch - 0.5;
    for (let j = Math.max(1, Math.floor(cy - r)); j <= Math.min(this.H - 2, Math.ceil(cy + r)); j++) {
      for (let i = Math.max(1, Math.floor(cx - r)); i <= Math.min(this.W - 2, Math.ceil(cx + r)); i++) {
        const d = Math.hypot(i - cx, j - cy);
        const k = j * this.W + i;
        if (d < r && !this.land[k]) this.cur[k] -= strength * (1 - d / r);
      }
    }
  }

  private step() {
    const { W, H, cur, prev, land } = this;
    for (let j = 1; j < H - 1; j++) {
      for (let i = 1; i < W - 1; i++) {
        const k = j * W + i;
        prev[k] = land[k] ? 0 : ((cur[k - 1] + cur[k + 1] + cur[k - W] + cur[k + W]) * 0.5 - prev[k]) * DAMP;
      }
    }
    this.prev = cur;
    this.cur = prev;
    this.dirty = true;
    this.floatPads(STEP);
    this.moveShore(STEP);
  }

  // Moves the waterline. Along the shore the water slowly breathes in and out, two sets
  // of waves (each timed differently along the shore) run up the bank fast and back
  // slower, and a ripple that reaches the shore pushes the water up there at once, to run
  // back as it fades. The ground stays wet where the water has been, and dries.
  private moveShore(dt: number) {
    this.clock += dt;
    const t = this.clock;
    const { tide } = this;
    const fall = Math.exp(-dt / 1.3);
    const dry = Math.exp(-dt / 1.6);
    const wave = (period: number, offset: number) => {
      const c = (((t / period + offset) % 1) + 1) % 1;
      return c < 0.3 ? 1 - (1 - c / 0.3) ** 2 : Math.max(0, 1 - (c - 0.3) / 0.45);
    };
    for (let n = 0; n < this.shore.length; n++) {
      const o = n * 7;
      const src = this.shoreFrom[n];
      const hit = src < 0 ? 0 : Math.min(1, (Math.abs(this.cur[src]) * SCALE) / 28);
      this.surge[n] = Math.max(hit, this.surge[n] * fall);
      const level = Math.max(
        tide[o + 1] * wave(5.3, tide[o]) - 1,
        tide[o + 3] * wave(7.9, tide[o + 2]) - 1,
        this.surge[n] * tide[o + 6] - 1,
        (4.5 * Math.sin(t * 0.33 + tide[o + 4]) - 4) * tide[o + 5],
      );
      this.level[n] = level;
      this.wet[n] = this.bank[n] < level ? 1 : this.wet[n] * dry;
    }
  }

  // Where pad `i` has been pushed, in px from its rest, for whatever sits on it.
  padPush(i: number): [number, number] {
    return [this.padShift[i * 2] ?? 0, this.padShift[i * 2 + 1] ?? 0];
  }

  private floatPads(dt: number) {
    const { W, H, cur, padShift: sh, padVel: v } = this;
    const height = (x: number, y: number) => {
      const i = Math.max(0, Math.min(W - 1, Math.floor(x / this.cw)));
      const j = Math.max(0, Math.min(H - 1, Math.floor(y / this.ch)));
      return cur[j * W + i];
    };
    this.pads.forEach((p, n) => {
      const x = p.x + sh[n * 2];
      const y = p.y + sh[n * 2 + 1];
      const e = p.r * 0.6;
      // The slope of the water under the pad. A ring starts as a dip, so its front
      // slopes up away from the center: pushing uphill moves the pad away from it.
      const gx = (height(x + e, y) - height(x - e, y)) / (2 * e);
      const gy = (height(x, y + e) - height(x, y - e)) / (2 * e);
      for (const [a, g] of [[0, gx], [1, gy]] as const) {
        const k = n * 2 + a;
        v[k] += (PAD_PUSH * g - PAD_SPRING * sh[k] - PAD_DAMP * v[k]) * dt;
        sh[k] += v[k] * dt;
      }
      // The stem only stretches so far.
      const d = Math.hypot(sh[n * 2], sh[n * 2 + 1]);
      if (d > this.padMax) {
        sh[n * 2] *= this.padMax / d;
        sh[n * 2 + 1] *= this.padMax / d;
        v[n * 2] *= 0.5;
        v[n * 2 + 1] *= 0.5;
      }
    });
  }

  frame(dt: number, time: number) {
    const { gl } = this;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 3) {
      this.step();
      this.acc -= STEP;
      steps++;
    }
    if (steps === 3) this.acc = 0;

    if (this.dirty) {
      const { bytes } = this;
      for (let k = 0; k < this.cur.length; k++) bytes[k * 4] = Math.max(0, Math.min(255, 128 + this.cur[k] * SCALE));
      this.pads.forEach((p, n) => {
        const gx = Math.round(128 + (this.padShift[n * 2] / this.padMax) * 127);
        const gy = Math.round(128 + (this.padShift[n * 2 + 1] / this.padMax) * 127);
        for (const k of p.cells) {
          bytes[k * 4 + 1] = gx;
          bytes[k * 4 + 2] = gy;
        }
      });
      for (let n = 0; n < this.shore.length; n++) {
        const k = this.shore[n] * 4;
        bytes[k + 1] = Math.max(0, Math.min(255, Math.round(128 + this.level[n] * 2)));
        bytes[k + 2] = Math.round(this.wet[n] * 255);
      }
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.W, this.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      this.dirty = false;
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.life);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    // The opening: the drop lands in the middle, and its ripple reveals the pond.
    if (this.born < 0) {
      this.born = WaterSurface.opened ? -1e9 : time;
      WaterSurface.opened = true;
    }
    const t = time - this.born;
    const [cx, cy] = [this.size[0] / 2, this.size[1] / 2];
    if (!this.splashed && t >= DROP) {
      this.splashed = true;
      this.disturb(cx, cy, 34 * this.scale, 3);
    }
    gl.uniform2f(this.loc("uCenter"), cx, cy);
    gl.uniform1f(this.loc("uReveal"), t > 60 ? 1e6 : rippleRadius(t, rippleFar(this.size[0], this.size[1])));

    // The wind turns slowly between east-southeast and south-southeast.
    const a = 0.55 + 0.35 * Math.sin(time * 0.04);
    gl.uniform1f(this.uTime, time);
    gl.uniform2f(this.uWind, Math.cos(a), Math.sin(a));

    // Once a look has fully faded in, the looks under it are no longer seen.
    this.time = time;
    const progress = (k: Look) => (k.fade > 0 ? Math.min(1, Math.max(0, (time - k.from) / k.fade)) : 1);
    for (let i = this.looks.length - 1; i > 0; i--) {
      if (progress(this.looks[i]) < 1) continue;
      this.looks.splice(0, i); // the textures stay kept
      break;
    }
    this.looks.forEach((k, i) => {
      const p = i === 0 ? 1 : progress(k);
      this.draw(k, p * p * (3 - 2 * p));
    });
  }

  dispose() {
    const { gl } = this;
    this.textures.forEach((t) => gl.deleteTexture(t));
    this.kept.forEach((k) => k.tex.forEach((t) => t && gl.deleteTexture(t)));
    gl.deleteBuffer(this.buffer);
    gl.deleteProgram(this.program);
  }
}
