import { type Layout, shoreDist } from "./scene";
import { seeded } from "./paint";

// The water surface, drawn with WebGL. It takes the painted pond and the fish layer as
// textures and bends them with a height field: wind from a tiling noise texture, plus a
// ripple simulation (the 2D wave equation on a coarse grid) that clicks, fish and frogs
// disturb. Slopes facing the light are brightened, so the waves read as light on water.
// On top it lays the lily pads (drifting and riding the ripples), the rocks, and the
// plants (bending in the same wind).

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
uniform sampler2D uLife;
uniform sampler2D uRipple;
uniform sampler2D uNoise;
uniform sampler2D uMask;
uniform sampler2D uPads;
uniform sampler2D uRocks;
uniform sampler2D uPlants;
uniform vec2 uSize;
uniform float uScale;
uniform vec2 uTexel;
uniform float uTime;
uniform vec2 uWind;
uniform vec3 uPaper;
varying vec2 vUv;

void main() {
  vec2 uv = vUv;
  float mask = texture2D(uMask, uv).r;

  // Ripples: the slope of the simulated height field.
  float l = texture2D(uRipple, uv - vec2(uTexel.x, 0.0)).r;
  float r = texture2D(uRipple, uv + vec2(uTexel.x, 0.0)).r;
  float u = texture2D(uRipple, uv - vec2(0.0, uTexel.y)).r;
  float d = texture2D(uRipple, uv + vec2(0.0, uTexel.y)).r;
  vec2 g = vec2(r - l, d - u) * 14.0;
  vec2 rippleSlope = g * mask;

  // Wind: two layers of small waves running downwind, stronger inside drifting gusts.
  vec2 p = uv * uSize / 240.0;
  float gust = texture2D(uNoise, p * 0.15 - uWind * uTime * 0.012).b;
  gust = 0.2 + 0.95 * smoothstep(0.35, 0.8, gust);
  vec2 n1 = texture2D(uNoise, p - uWind * uTime * 0.045).rg * 2.0 - 1.0;
  vec2 n2 = texture2D(uNoise, p * 2.7 - uWind * uTime * 0.11 + 0.37).rg * 2.0 - 1.0;
  g += (n1 * 0.55 + n2 * 0.45) * 0.4 * gust;
  g *= mask;

  vec2 off = g * 9.0 / uSize;
  vec4 paint = texture2D(uWater, uv + off);
  vec3 water = paint.rgb + uPaper * (1.0 - paint.a);
  vec4 life = texture2D(uLife, uv + off * 1.5);
  vec3 col = water * (1.0 - life.a) + life.rgb;

  // Wind-roughened water reflects more sky, so gusts show as drifting lighter patches.
  col += vec3(0.85, 0.93, 0.95) * smoothstep(0.45, 1.15, gust) * 0.06 * mask;

  float lit = dot(g, vec2(-0.6, -0.8));
  col += vec3(0.95, 1.0, 1.0) * (lit * 0.09 + smoothstep(0.2, 0.6, lit) * 0.14) * mask;

  // Lily pads drift a little downwind and ride the ripples.
  vec2 drift = texture2D(uNoise, p * 0.08 - uWind * uTime * 0.006).rg * 2.0 - 1.0;
  vec2 padOff = (drift * 2.5 + uWind * gust * 1.5) * uScale + rippleSlope * 6.0;
  vec4 pads = texture2D(uPads, uv - padOff / uSize);
  col = col * (1.0 - pads.a) + pads.rgb;

  vec4 rocks = texture2D(uRocks, uv);
  col = col * (1.0 - rocks.a) + rocks.rgb;

  // Plants bend downwind as gusts pass over, and their leaves flutter.
  vec2 q = uv * uSize / 200.0;
  float landGust = smoothstep(0.3, 0.85, texture2D(uNoise, q * 0.18 - uWind * uTime * 0.035).b);
  vec2 bend = texture2D(uNoise, q * 0.45 - uWind * uTime * 0.09).rg * 2.0 - 1.0;
  vec2 flutter = texture2D(uNoise, q * 2.5 + vec2(uTime * 0.31, -uTime * 0.23)).rg * 2.0 - 1.0;
  vec2 sway = (uWind * (0.4 + 2.2 * landGust) * (0.6 + 0.4 * bend.x) + bend * (0.6 + landGust)) * uScale
    + flutter * 0.7 * uScale;
  vec4 plants = texture2D(uPlants, uv - sway / uSize);
  col = col * (1.0 - plants.a) + plants.rgb;

  gl_FragColor = vec4(col, 1.0);
}`;

const CELL = 6; // about this many px per ripple cell
const STEP = 1 / 30; // the ripples advance at a fixed 30 steps a second
const DAMP = 0.982;
const SCALE = 40; // height to byte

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
export type Layers = Record<"painting" | "life" | "pads" | "rocks" | "plants", HTMLCanvasElement>;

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

  // Returns null where WebGL is missing or too small for the painting.
  static create(canvas: HTMLCanvasElement, l: Layout, layers: Layers, dpr: number) {
    try {
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
      if (!gl) return null;
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
      if (layers.painting.width > max || layers.painting.height > max) return null;
      if ((gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) as number) < 8) return null;
      return new WaterSurface(gl, canvas, l, layers, dpr);
    } catch {
      return null;
    }
  }

  private constructor(
    private gl: WebGLRenderingContext,
    canvas: HTMLCanvasElement,
    l: Layout,
    { painting, life, pads, rocks, plants }: Layers,
    dpr: number,
  ) {
    this.life = life;
    canvas.width = Math.round(l.w * dpr);
    canvas.height = Math.round(l.h * dpr);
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
    this.bytes = new Uint8Array(this.W * this.H).fill(128);
    // Land cells hold still. The mask is 0 on land, rising to 1 a little way into the water.
    this.land = new Uint8Array(this.W * this.H);
    const mask = new Uint8Array(this.W * this.H);
    for (let j = 0; j < this.H; j++) {
      for (let i = 0; i < this.W; i++) {
        const k = j * this.W + i;
        const d = shoreDist(l, (i + 0.5) * this.cw, (j + 0.5) * this.ch);
        const edge = i === 0 || j === 0 || i === this.W - 1 || j === this.H - 1;
        this.land[k] = edge || d === 0 ? 1 : 0;
        mask[k] = Math.round(Math.min(1, d / (16 * l.s)) * 255);
      }
    }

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
    // Painted layers are uploaded once, premultiplied, for simple "over" blending.
    const still = (unit: number, name: string, source: HTMLCanvasElement) => {
      texture(unit, name);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    };
    still(0, "uWater", painting);
    still(5, "uPads", pads);
    still(6, "uRocks", rocks);
    still(7, "uPlants", plants);
    texture(1, "uLife");
    texture(2, "uRipple");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.W, this.H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.bytes);
    texture(3, "uNoise", true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 128, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseTexture(128));
    texture(4, "uMask");
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.W, this.H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, mask);

    gl.uniform2f(gl.getUniformLocation(program, "uSize"), l.w, l.h);
    gl.uniform1f(gl.getUniformLocation(program, "uScale"), l.s);
    gl.uniform2f(gl.getUniformLocation(program, "uTexel"), 1 / this.W, 1 / this.H);
    gl.uniform3f(gl.getUniformLocation(program, "uPaper"), 0xf3 / 255, 0xee / 255, 0xe3 / 255);
    this.uTime = gl.getUniformLocation(program, "uTime");
    this.uWind = gl.getUniformLocation(program, "uWind");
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
      for (let k = 0; k < this.cur.length; k++) this.bytes[k] = Math.max(0, Math.min(255, 128 + this.cur[k] * SCALE));
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, this.W, this.H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.bytes);
      this.dirty = false;
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.life);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    // The wind turns slowly between east-southeast and south-southeast.
    const a = 0.55 + 0.35 * Math.sin(time * 0.04);
    gl.uniform1f(this.uTime, time);
    gl.uniform2f(this.uWind, Math.cos(a), Math.sin(a));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    const { gl } = this;
    this.textures.forEach((t) => gl.deleteTexture(t));
    gl.deleteBuffer(this.buffer);
    gl.deleteProgram(this.program);
  }
}
