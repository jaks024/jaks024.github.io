"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MotionConfig, motion } from "motion/react";
import { type PondObject, branches, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { About } from "./About";
import { PondLife } from "./life";
import { NOTE_TILT, finish, makeLayout, paintObject, paintSurface, paintWater } from "./scene";
import { THEMES, type ThemeId } from "./themes";
import { type LookLayer, WaterSurface } from "./waterGL";

// The screen size the pond is painted for. Small height changes (a phone's address bar
// showing and hiding) are ignored, so the painting is not redone while scrolling chrome.
let committed = "";
const readSize = () => `${window.innerWidth}x${window.innerHeight}`;
const getSize = () => (committed ||= readSize());
const getServerSize = () => "";
function subscribe(onChange: () => void) {
  let timer = 0;
  const onResize = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const [w, h] = committed.split("x").map(Number);
      if (window.innerWidth !== w || Math.abs(window.innerHeight - h) > 120) {
        committed = readSize();
        onChange();
      }
    }, 180);
  };
  window.addEventListener("resize", onResize);
  return () => {
    window.removeEventListener("resize", onResize);
    window.clearTimeout(timer);
  };
}

const dprOf = () => Math.min(2, window.devicePixelRatio || 1);
const CANVAS = "pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-1000 group-data-[ready=true]:opacity-100";
const FADE = 1.4; // seconds the pond takes to change from one theme to the next
const BUDGET_MS = 9; // painting time per frame while a theme change is painted

export function Pond() {
  const size = useSyncExternalStore(subscribe, getSize, getServerSize);
  const layout = useMemo(() => {
    if (!size) return null;
    const [w, h] = size.split("x").map(Number);
    return makeLayout(w, h);
  }, [size]);

  const box = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLCanvasElement>(null);
  const under = useRef<HTMLCanvasElement>(null);
  const pads = useRef<HTMLCanvasElement>(null);
  const rocks = useRef<HTMLCanvasElement>(null);
  const plants = useRef<HTMLCanvasElement>(null);
  const grass = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const life = useRef<PondLife | null>(null);
  const retheme = useRef<((t: ThemeId) => void) | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [about, setAbout] = useState(true);
  const [shown, setShown] = useState<ThemeId>("day"); // the theme the pond has changed to
  const branch = branches.find((b) => b.id === openId) ?? null;
  const theme: ThemeId = branch?.theme ?? "day";
  const themeNow = useRef(theme); // read when the pond is repainted for a new screen size
  useEffect(() => {
    themeNow.current = theme;
  }, [theme]);

  useEffect(() => {
    if (!layout) return;
    const dpr = dprOf();
    const prep = (c: HTMLCanvasElement) => {
      c.width = Math.round(layout.w * dpr);
      c.height = Math.round(layout.h * dpr);
      c.style.width = `${layout.w}px`;
      c.style.height = `${layout.h}px`;
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return ctx;
    };
    // The 2D canvases hold the painting of the current theme. Without WebGL they are what
    // is seen; with it they are only the sources the water's textures are made from.
    const paint = function* (t: ThemeId) {
      yield* paintWater(prep(water.current!), layout, THEMES[t]);
      return yield* paintSurface(
        { pads: prep(pads.current!), rocks: prep(rocks.current!), plants: prep(plants.current!), grass: prep(grass.current!) },
        layout,
        THEMES[t],
      );
    };
    const first = themeNow.current;
    const roots = finish(paint(first));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pond = new PondLife(layout, prep(under.current!), prep(top.current!), dpr, still);
    pond.setTheme(first);
    setShown(first);
    life.current = pond;

    // The WebGL water shows the painting and the fish through moving water, with the pads
    // and plants moving in the wind. The 2D canvases come back if WebGL is missing or lost.
    const gl = glass.current!;
    const sources = {
      painting: water.current!,
      life: under.current!,
      pads: pads.current!,
      rocks: rocks.current!,
      plants: plants.current!,
      grass: grass.current!,
    };
    const flat = (on: boolean) => {
      for (const c of Object.values(sources)) c.style.visibility = on ? "" : "hidden";
      gl.style.display = on ? "none" : "";
    };
    let surface = still ? null : WaterSurface.create(gl, layout, sources, roots, THEMES[first], dpr);
    flat(!surface);
    pond.attach(surface);
    const onLost = () => {
      surface = null;
      pond.attach(null);
      flat(true);
    };
    gl.addEventListener("webglcontextlost", onLost);

    // A theme change paints the new theme a slice per frame (the water keeps showing the
    // old one meanwhile), then fades it in. Without WebGL it is painted at once.
    let wanted = first;
    let raf = 0;
    const show = (t: ThemeId) => {
      pond.setTheme(t);
      setShown(t);
    };
    // The painted layers become bitmaps off the main thread, which then upload quickly.
    const pourIn = async (t: ThemeId) => {
      const keys: LookLayer[] = ["painting", "pads", "rocks", "plants", "grass"];
      const maps = await Promise.all(keys.map((k) => createImageBitmap(sources[k], { premultiplyAlpha: "premultiply" })));
      if (t !== wanted || !surface) return maps.forEach((m) => m.close());
      surface.retheme(Object.fromEntries(keys.map((k, i) => [k, maps[i]])) as Record<LookLayer, ImageBitmap>, THEMES[t], FADE);
      maps.forEach((m) => m.close());
      show(t);
    };
    retheme.current = (t) => {
      if (t === wanted) return;
      wanted = t;
      cancelAnimationFrame(raf);
      const job = paint(t);
      if (!surface) {
        finish(job);
        show(t);
        return;
      }
      const slice = () => {
        const end = performance.now() + BUDGET_MS;
        while (performance.now() < end) {
          if (job.next().done) {
            void pourIn(t);
            return;
          }
        }
        raf = requestAnimationFrame(slice);
      };
      raf = requestAnimationFrame(slice);
    };

    pond.start();
    box.current!.dataset.ready = "true";
    return () => {
      pond.stop();
      cancelAnimationFrame(raf);
      gl.removeEventListener("webglcontextlost", onLost);
      surface?.dispose();
      retheme.current = null;
      life.current = null;
    };
  }, [layout]);

  useEffect(() => retheme.current?.(theme), [theme]);

  const dim = shown === "night" ? "brightness(0.66) saturate(0.75)" : "none";

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={box}
        className="group fixed inset-0 overflow-hidden bg-paper lowercase"
        onPointerMove={(e) => life.current?.move(e.clientX, e.clientY)}
        onPointerLeave={() => life.current?.leave()}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("[data-solid]")) return;
          life.current?.tap(e.clientX, e.clientY);
        }}
      >
        <canvas ref={water} aria-hidden className={CANVAS} />
        <canvas ref={under} aria-hidden className={CANVAS} />
        <canvas ref={pads} aria-hidden className={CANVAS} />
        <canvas ref={rocks} aria-hidden className={CANVAS} />
        <canvas ref={grass} aria-hidden className={CANVAS} />
        <canvas ref={plants} aria-hidden className={CANVAS} />
        <canvas ref={glass} aria-hidden className={CANVAS} style={{ display: "none" }} />
        <canvas ref={top} aria-hidden className={CANVAS} />

        {layout && (
          <Floater
            kind="note"
            ariaLabel={`About ${profile.name}`}
            index={0}
            x={layout.note.x}
            y={layout.note.y}
            size={layout.objectSize * 1.15}
            dim={dim}
            onNear={() => life.current?.ripple(layout.note.x, layout.note.y, layout.objectSize * 0.8)}
            onOpen={() => {
              setOpenId(null);
              setAbout(true);
            }}
          >
            <span
              aria-hidden
              className="absolute inset-0 grid place-items-center font-hand leading-none text-ink"
              style={{ rotate: `${NOTE_TILT}rad`, fontSize: layout.objectSize * 0.19, paddingBottom: layout.objectSize * 0.12 }}
            >
              {profile.name}
            </span>
          </Floater>
        )}
        {layout &&
          branches.map((b, i) => (
            <Floater
              key={b.id}
              kind={b.object}
              ariaLabel={`Open ${b.title}`}
              index={i + 1}
              x={layout.spots[i].x}
              y={layout.spots[i].y}
              size={layout.objectSize}
              dim={dim}
              onNear={() => life.current?.ripple(layout.spots[i].x, layout.spots[i].y, layout.objectSize * 0.75)}
              onOpen={() => {
                setOpenId(b.id);
                setAbout(true);
              }}
            />
          ))}

        <About open={about} branch={branch} onShow={() => setAbout(true)} onHide={() => setAbout(false)} />
      </div>
    </MotionConfig>
  );
}

type FloaterProps = {
  kind: PondObject | "note";
  ariaLabel: string;
  index: number;
  x: number;
  y: number;
  size: number;
  dim: string; // a filter that darkens the object at night
  onNear: () => void;
  onOpen: () => void;
  children?: React.ReactNode;
};

// One object bobbing on the water. Hovering stirs the water; clicking shows its part of my
// life in the corner panel.
function Floater({ kind, ariaLabel, index, x, y, size, dim, onNear, onOpen, children }: FloaterProps) {
  const art = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = art.current!;
    const dpr = dprOf();
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintObject(ctx, kind, size);
  }, [kind, size]);

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      onPointerEnter={onNear}
      onFocus={onNear}
      aria-label={ariaLabel}
      className="group/obj absolute cursor-pointer rounded-full outline-none transition-[filter] duration-[1400ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dashed focus-visible:outline-[rgb(42_39_35/0.6)]"
      style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, filter: dim }}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.5 + index * 0.12, duration: 0.7, ease: EASE_OUT }}
    >
      <motion.span
        className="block size-full"
        animate={{ rotate: [-5, 5], y: [-2, 2] }}
        transition={{
          rotate: { duration: 4.5 + index * 0.7, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" },
          y: { duration: 3.2 + index * 0.5, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" },
        }}
      >
        <span className="relative block size-full transition-transform duration-300 ease-out group-hover/obj:scale-110">
          <canvas ref={art} className="size-full" style={{ width: size, height: size }} />
          {children}
        </span>
      </motion.span>
    </motion.button>
  );
}
