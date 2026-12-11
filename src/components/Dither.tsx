"use client";

import { useEffect, useRef } from "react";
import type { Scene } from "@/content";

// 8x8 Bayer matrix, normalized to 0..1: the threshold pattern of ordered dithering.
const BAYER = (() => {
  const m = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46,
    6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57,
    25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  return m.map((v) => (v + 0.5) / 64);
})();

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Draws the scene on a small canvas. With light ink, the empty parts are black and the
// marks are light, so they map to ink the same way in both themes.
async function drawScene(ctx: CanvasRenderingContext2D, scene: Scene, w: number, h: number, lightInk: boolean) {
  const tone = (v: number) => {
    const c = lightInk ? 255 - v : v;
    return `rgb(${c} ${c} ${c})`;
  };
  ctx.fillStyle = tone(255);
  ctx.fillRect(0, 0, w, h);
  if (scene.kind === "image") {
    cover(ctx, await loadImage(scene.src), 0, 0, w, h);
  } else if (scene.kind === "collage") {
    // A moodboard: masonry columns of artwork.
    const imgs = await Promise.all(scene.srcs.map(loadImage));
    const cols = 3;
    const gap = Math.max(2, Math.round(w / 90));
    const colW = (w - gap * (cols + 1)) / cols;
    const rand = seeded(7);
    let i = 0;
    for (let c = 0; c < cols; c++) {
      let y = gap - rand() * colW * 0.6;
      while (y < h) {
        const img = imgs[i++ % imgs.length];
        const ch = colW * (0.7 + rand() * 0.7);
        cover(ctx, img, gap + c * (colW + gap), y, colW, ch);
        y += ch + gap;
      }
    }
  } else {
    // An editor: indented rows of code tokens.
    const rand = seeded(3);
    const line = Math.max(4, Math.round(h / 70));
    let indent = 0;
    for (let y = line; y < h; y += line * 1.8) {
      ctx.fillStyle = tone(187);
      ctx.fillRect(line, y, line * 1.5, line);
      if (rand() < 0.12) continue;
      indent = Math.max(0, Math.min(5, indent + Math.round(rand() * 2 - 1)));
      let x = line * 5 + indent * line * 2.5;
      const tokens = 1 + Math.floor(rand() * 5);
      for (let t = 0; t < tokens && x < w; t++) {
        const tw = line * (2 + rand() * 9);
        ctx.fillStyle = tone([17, 85, 136, 51][Math.floor(rand() * 4)]);
        ctx.fillRect(x, y, tw, line);
        x += tw + line * 1.2;
      }
    }
  }
}

type Props = { scene: Scene; reduceMotion: boolean; className?: string };

// Draws `scene` as 1-bit ordered dither in the current text color.
// It dissolves in from the left edge, as if the line on that side draws it.
export function Dither({ scene, reduceMotion, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    let cancelled = false;

    const render = async () => {
      cancelAnimationFrame(raf);
      const rect = canvas.getBoundingClientRect();
      const cell = rect.width < 500 ? 2 : 3;
      const cols = Math.max(1, Math.ceil(rect.width / cell));
      const rows = Math.max(1, Math.ceil(rect.height / cell));
      const src = document.createElement("canvas");
      src.width = cols;
      src.height = rows;
      const sctx = src.getContext("2d", { willReadFrequently: true });
      if (!sctx) return;
      const [r, g, b] = (getComputedStyle(canvas).color.match(/\d+/g) ?? ["0", "0", "0"]).map(Number);
      // Dark ink on light paper draws the shadows. Light ink on dark paper draws the lights,
      // so the picture never turns into a negative.
      const lightInk = 0.299 * r + 0.587 * g + 0.114 * b > 128;
      try {
        await drawScene(sctx, scene, cols, rows, lightInk);
      } catch {
        return; // an image failed to load: show nothing
      }
      if (cancelled) return;

      const px = sctx.getImageData(0, 0, cols, rows).data;
      const dark = new Float32Array(cols * rows);
      for (let i = 0; i < dark.length; i++) {
        const lum = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
        const ink = lightInk ? lum : 1 - lum;
        dark[i] = Math.min(1, Math.max(0, (ink - 0.5) * 1.35 + 0.5));
      }

      canvas.width = cols;
      canvas.height = rows;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const out = ctx.createImageData(cols, rows);
      for (let i = 0; i < dark.length; i++) {
        out.data[i * 4] = r;
        out.data[i * 4 + 1] = g;
        out.data[i * 4 + 2] = b;
      }

      const paint = (p: number) => {
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const i = y * cols + x;
            const reveal = Math.min(1, Math.max(0, p * 1.7 - (x / cols) * 0.7));
            out.data[i * 4 + 3] = dark[i] * reveal > BAYER[(y % 8) * 8 + (x % 8)] ? 255 : 0;
          }
        }
        ctx.putImageData(out, 0, 0);
      };

      if (reduceMotion) return paint(1);
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 900);
        paint(1 - Math.pow(1 - t, 3));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    render();
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) return void (first = false);
      render();
    });
    observer.observe(canvas);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [scene, reduceMotion]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%" }}
    />
  );
}
