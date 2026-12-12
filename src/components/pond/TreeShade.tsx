"use client";

import { useEffect, useRef } from "react";
import { type RGB, between, ellipse, gauss, leaf, seeded, wash } from "./paint";

// The shadow of a tree standing off the bottom-left corner, cast over the pond. The text
// of the corner panel sits in its dense middle. Its leafy edge sways in the wind and
// lets a few spots of sun through, away from the text.

const SHADE: RGB = [12, 24, 26];

type Props = {
  small?: boolean; // the little shadow that holds the "show" button when the panel is hidden
  keepClear?: { w: number; h: number }; // the text box in the corner: no sun spots there
};

export function TreeShade({ small = false, keepClear }: Props) {
  const canopy = useRef<HTMLCanvasElement>(null);
  const strays = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const paint = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const phone = w < 640;
      // The shadow is an uneven oval around the corner, this wide and tall.
      const rx = small ? 300 : phone ? w * 2.2 : Math.min(900, w * 0.75);
      const ry = small ? 230 : phone ? h * 0.78 : Math.min(1150, h * 1.25);
      const prep = (c: HTMLCanvasElement) => {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        const ctx = c.getContext("2d")!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return ctx;
      };
      const rand = seeded(small ? 43 : 41);
      // How far out the canopy reaches at each angle (0 along the bottom, 90° up the side).
      const p1 = rand() * 6;
      const p2 = rand() * 6;
      const reach = (a: number) => 1 + 0.1 * Math.sin(a * 5 + p1) + 0.06 * Math.sin(a * 11 + p2);
      const at = (a: number, f: number): [number, number] => [Math.cos(a) * rx * f, h - Math.sin(a) * ry * f];

      // The canopy: the dense middle, soft at the edge.
      const c = prep(canopy.current!);
      c.save();
      c.translate(0, h);
      c.scale(rx, ry);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      const rgba = (a: number) => `rgba(${SHADE.join(",")},${a})`;
      g.addColorStop(0, rgba(0.95));
      g.addColorStop(0.55, rgba(0.9));
      g.addColorStop(0.72, rgba(0.62));
      g.addColorStop(0.86, rgba(0.18));
      g.addColorStop(1, rgba(0));
      c.fillStyle = g;
      c.fillRect(0, -1, 1, 1);
      c.restore();

      // The leafy edge: clumps of leaves around the rim of the canopy, and a few stray
      // branches beyond it on a layer of their own, which sways a little differently.
      const o = prep(strays.current!);
      const clump = (l: CanvasRenderingContext2D, x: number, y: number, r: number, strength: number) => {
        wash(l, ellipse(x, y, r * 0.75, r * 0.65, 12, rand() * 3), SHADE, rand, { layers: 6, alpha: 0.11 * strength, spread: 0.25, edge: 0 });
        // Leaves at odd angles and depths, so the clump reads as foliage, not a flower.
        const n = 12 + Math.floor(rand() * 8);
        for (let i = 0; i < n; i++) {
          const a = rand() * Math.PI * 2;
          const d = r * between(rand, 0.1, 0.55);
          const len = r * between(rand, 0.3, 0.6);
          const sx = x + Math.cos(a) * d;
          const sy = y + Math.sin(a) * d;
          const tilt = a + gauss(rand) * 0.7;
          wash(l, leaf(sx, sy, len, len * between(rand, 0.35, 0.55), tilt, 8), SHADE, rand, {
            layers: 3,
            alpha: 0.13 * strength,
            spread: 0.15,
            edge: 0,
          });
        }
      };
      const scale = small ? 0.45 : phone ? 0.7 : 1;
      const count = small ? 14 : 34;
      for (let i = 0; i < count; i++) {
        const a = ((i + rand() * 0.8) / count) * (Math.PI / 2);
        const [x, y] = at(a, reach(a) * between(rand, 0.74, 0.9));
        clump(c, x, y, between(rand, 50, 105) * scale, 1);
      }
      for (let i = 0; i < count / 2; i++) {
        const a = rand() * (Math.PI / 2);
        const [x, y] = at(a, reach(a) * between(rand, 0.95, 1.12));
        clump(o, x, y, between(rand, 28, 60) * scale, 0.6);
      }

      // Sun through gaps in the leaves, only near the edge and clear of the text.
      c.globalCompositeOperation = "destination-out";
      for (let i = 0, n = 0; i < 400 && n < (small ? 4 : 14); i++) {
        const a = rand() * (Math.PI / 2);
        const [x, y] = at(a, reach(a) * between(rand, 0.6, 0.95));
        if (keepClear && x < keepClear.w + 30 && y > h - keepClear.h - 30) continue;
        n++;
        const r = between(rand, 7, 18) * scale;
        wash(c, ellipse(x, y, r, r * between(rand, 0.55, 0.9), 10, rand() * 3), [0, 0, 0], rand, { layers: 4, alpha: 0.12, spread: 0.3, edge: 0 });
      }
      c.globalCompositeOperation = "source-over";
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
    };
  }, [small, keepClear]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <canvas ref={canopy} className="tree-sway absolute inset-0 size-full blur-[3px]" />
      <canvas ref={strays} className="tree-sway-strays absolute inset-0 size-full blur-[3px]" />
    </div>
  );
}
