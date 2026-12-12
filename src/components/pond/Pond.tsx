"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MotionConfig, motion } from "motion/react";
import { type PondObject, branches, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { About } from "./About";
import { PondLife } from "./life";
import { NOTE_TILT, type Roots, finish, makeLayout, paintObject, paintSurface, paintWater } from "./scene";
import { tracePath } from "./paint";
import { THEMES, type ThemeId } from "./themes";
import { DROP, SPREAD, SPREAD_EASE, TEXT, TREE, rippleFar, rippleReaches } from "./intro";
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
const FADE = 0.6; // seconds the pond takes to change from one theme to the next
const BUDGET_MS = 9; // painting time per frame while the pond is first painted
const RETHEME_MS = 12; // while a theme someone opened is painted, if it is not ready yet
const AHEAD_MS = 3; // while the other themes are painted ahead of time
const AHEAD_AFTER = 2.5; // seconds after the pond shows before painting ahead starts
// The painted layers become textures that are all kept, so their size is capped: no
// sharper than the water is drawn (1.5x), and about 2 megapixels a layer at most.
const LAYER_PX = 2.1e6;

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
  // The opening: a spinner while the pond is painted, then a drop falls in the middle and
  // its ripple reveals the pond; the objects come up as it reaches them, then the tree and
  // the text. With reduced motion everything comes in at once.
  const [ready, setReady] = useState(false);
  // Whether the gathering drop was on screen by then: the falling drop takes over from it
  // at the same size, so there is no jump. It shows only after a moment (globals.css).
  const [gathered, setGathered] = useState(false);
  const opened = useRef(0);
  useEffect(() => {
    opened.current = performance.now();
  }, []);
  const [quick, setQuick] = useState(false);
  const at = (s: number) => (quick ? 0 : s);
  const far = layout ? rippleFar(layout.w, layout.h) : 0;
  const reaches = (x: number, y: number) => (layout ? at(rippleReaches(Math.hypot(x - layout.w / 2, y - layout.h / 2), far) + 0.05) : 0);
  // Without WebGL the painted canvases are seen; they are revealed by the same ripple.
  const revealed = {
    clipPath: `circle(${ready ? far : 0}px at 50% 50%)`,
    transition: quick ? "none" : `clip-path ${SPREAD}s ${SPREAD_EASE} ${DROP}s`,
  };
  const branch = branches.find((b) => b.id === openId) ?? null;
  const theme: ThemeId = branch?.theme ?? "day";
  const themeNow = useRef(theme); // read when the pond is repainted for a new screen size
  useEffect(() => {
    themeNow.current = theme;
  }, [theme]);

  useEffect(() => {
    if (!layout) return;
    const dpr = dprOf();
    const paintDpr = Math.min(dpr, 1.5, Math.sqrt(LAYER_PX / (layout.w * layout.h)));
    const prep = (c: HTMLCanvasElement, d = paintDpr) => {
      c.width = Math.round(layout.w * d);
      c.height = Math.round(layout.h * d);
      c.style.width = `${layout.w}px`;
      c.style.height = `${layout.h}px`;
      const ctx = c.getContext("2d")!;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      return ctx;
    };
    // The water and the ground are painted apart, each across the whole screen. The
    // water shader lays one over the other up to a moving waterline; without WebGL, the
    // visible canvas shows the water over the ground inside the shore.
    const pondC = document.createElement("canvas");
    const groundC = document.createElement("canvas");
    const composite = () => {
      const c = prep(water.current!);
      c.drawImage(groundC, 0, 0, layout.w, layout.h);
      c.save();
      tracePath(c, layout.shore);
      c.clip();
      c.drawImage(pondC, 0, 0, layout.w, layout.h);
      c.restore();
    };
    // The 2D canvases hold the painting of the current theme. Without WebGL they are what
    // is seen; with it they are only the sources the water's textures are made from.
    const paint = function* (t: ThemeId) {
      yield* paintWater(prep(pondC), prep(groundC), layout, THEMES[t]);
      if (!surface) composite(); // only seen without WebGL
      yield;
      return yield* paintSurface(
        { pads: prep(pads.current!), rocks: prep(rocks.current!), plants: prep(plants.current!), grass: prep(grass.current!) },
        layout,
        THEMES[t],
      );
    };
    const first = themeNow.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gl = glass.current!;
    const sources = {
      painting: pondC,
      ground: groundC,
      life: under.current!,
      pads: pads.current!,
      rocks: rocks.current!,
      plants: plants.current!,
      grass: grass.current!,
    };
    const keys: LookLayer[] = ["painting", "ground", "pads", "rocks", "plants", "grass"];
    // The painted layers become bitmaps off the main thread, which then upload quickly.
    const bitmaps = async () => {
      const maps = await Promise.all(keys.map((k) => createImageBitmap(sources[k], { premultiplyAlpha: "premultiply" })));
      return Object.fromEntries(keys.map((k, i) => [k, maps[i]])) as Record<LookLayer, ImageBitmap>;
    };
    const flat = (on: boolean) => {
      for (const c of [water.current!, ...Object.values(sources)]) c.style.visibility = on ? "" : "hidden";
      gl.style.display = on ? "none" : "";
    };

    let alive = true;
    let raf = 0;
    let pond: PondLife | null = null;
    let surface: WaterSurface | null = null;
    // Paints a theme a slice per frame, so the page never freezes while the pond is painted.
    const sliced = <T,>(job: Generator<void, T>, done: (value: T) => void, budget = BUDGET_MS) => {
      const slice = () => {
        const end = performance.now() + budget;
        while (performance.now() < end) {
          const r = job.next();
          if (r.done) return done(r.value);
        }
        raf = requestAnimationFrame(slice);
      };
      raf = requestAnimationFrame(slice);
    };
    const onLost = () => {
      surface = null;
      pond?.attach(null);
      flat(true);
    };
    gl.addEventListener("webglcontextlost", onLost);

    // The 2D canvases hold the painting of the current theme. Without WebGL they are what
    // is seen; with it they are only the sources the water's textures are made from. The
    // WebGL water shows the painting and the fish through moving water, with the pads and
    // plants moving in the wind. The 2D canvases come back if WebGL is missing or lost.
    sliced(paint(first), (roots) => {
      raf = requestAnimationFrame(async () => {
        pond = new PondLife(layout, prep(under.current!, dpr), prep(top.current!, dpr), dpr, still);
        pond.setTheme(first);
        life.current = pond;
        const maps = still ? null : await bitmaps();
        if (!alive) return maps && Object.values(maps).forEach((m) => m.close());
        surface = maps ? WaterSurface.create(gl, layout, { ...maps, life: sources.life }, roots, THEMES[first], dpr) : null;
        if (maps) Object.values(maps).forEach((m) => m.close());
        flat(!surface);
        pond.attach(surface);
        setShown(first);
        pond.start();
        box.current!.dataset.ready = "true";
        setQuick(still);
        setGathered(performance.now() - opened.current > 450);
        setReady(true);
        aheadFrom = performance.now() + AHEAD_AFTER * 1000;
        retheme.current?.(themeNow.current); // in case an object was opened while painting
        work();
      });
    });

    // Every theme is painted ahead of time, a little each frame, and kept on the graphics
    // chip, so a theme change only fades. A theme someone opens before it is ready is
    // painted next, faster. Without WebGL a theme is painted at once when it is opened.
    let wanted = first;
    let aheadFrom = Infinity;
    let job: { t: ThemeId; run: Generator<void, Roots> } | null = null;
    const uploading = new Set<ThemeId>();
    const show = (t: ThemeId) => {
      surface?.show(t, FADE);
      pond?.setTheme(t);
      setShown(t);
    };
    // Turns the painted canvases into bitmaps (a copy taken now, so the next theme can be
    // painted at once), then uploads them a layer per frame.
    const keep = async (t: ThemeId) => {
      uploading.add(t);
      const maps = await Promise.all(keys.map((k) => createImageBitmap(sources[k], { premultiplyAlpha: "premultiply" })));
      for (let i = 0; i < keys.length; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        if (!alive || !surface) break;
        surface.keepLayer(THEMES[t], keys[i], maps[i]);
      }
      maps.forEach((m) => m.close());
      uploading.delete(t);
      if (alive && surface?.has(t) && t === wanted) show(t);
      work();
    };
    const waiting = (t: ThemeId) => !surface!.has(t) && !uploading.has(t);
    let working = false;
    const work = () => {
      if (working || !alive || !surface) return;
      working = true;
      const frame = () => {
        if (!alive || !surface) return void (working = false);
        if (job && job.t !== wanted && waiting(wanted)) job = null; // the opened theme goes first
        if (!job) {
          const ahead = performance.now() >= aheadFrom;
          const t = waiting(wanted) ? wanted : ahead ? (Object.keys(THEMES) as ThemeId[]).find(waiting) : undefined;
          if (!t) {
            working = false;
            if (!ahead && aheadFrom < Infinity) setTimeout(work, aheadFrom - performance.now());
            return;
          }
          job = { t, run: paint(t) };
        }
        const end = performance.now() + (job.t === wanted ? RETHEME_MS : AHEAD_MS);
        while (performance.now() < end) {
          if (!job.run.next().done) continue;
          void keep(job.t);
          job = null;
          break;
        }
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    retheme.current = (t) => {
      if (t === wanted || !pond) return;
      wanted = t;
      if (!surface) {
        finish(paint(t));
        show(t);
      } else if (surface.has(t)) show(t);
      else work();
    };

    return () => {
      alive = false;
      pond?.stop();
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
        {/* Without WebGL these canvases are seen. With it, the water draws them and shows
            the opening's ripple itself. */}
        <canvas ref={water} aria-hidden className={CANVAS} style={revealed} />
        <canvas ref={under} aria-hidden className={CANVAS} style={revealed} />
        <canvas ref={pads} aria-hidden className={CANVAS} style={revealed} />
        <canvas ref={rocks} aria-hidden className={CANVAS} style={revealed} />
        <canvas ref={grass} aria-hidden className={CANVAS} style={revealed} />
        <canvas ref={plants} aria-hidden className={CANVAS} style={revealed} />
        <canvas ref={glass} aria-hidden className={CANVAS} style={{ display: "none" }} />
        <canvas ref={top} aria-hidden className={CANVAS} style={revealed} />

        {/* A drop gathers while the pond is painted (it shows only if that takes a
            moment); then it falls away from us into the middle of the pond. */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-20">
          {!ready && <span className="pond-spinner" />}
          {ready && !quick && (
            <motion.span
              className="pond-drop"
              initial={{ scale: 1, opacity: gathered ? 1 : 0 }}
              animate={{ scale: [1, 0.4], opacity: gathered ? [1, 1, 0] : [0, 1, 1, 0] }}
              transition={{
                duration: DROP,
                ease: "easeIn",
                opacity: { duration: DROP, times: gathered ? [0, 0.9, 1] : [0, 0.15, 0.9, 1] },
              }}
            />
          )}
        </div>

        {layout && (
          <Floater
            kind="note"
            ariaLabel={`About ${profile.name}`}
            index={0}
            show={ready}
            delay={reaches(layout.note.x, layout.note.y)}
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
              show={ready}
              delay={reaches(layout.spots[i].x, layout.spots[i].y)}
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

        <About
          open={about}
          branch={branch}
          onShow={() => setAbout(true)}
          onHide={() => setAbout(false)}
          show={ready}
          treeDelay={at(TREE)}
          textDelay={at(TEXT)}
        />
      </div>
    </MotionConfig>
  );
}

type FloaterProps = {
  kind: PondObject | "note";
  ariaLabel: string;
  index: number;
  show: boolean; // false until the pond is painted
  delay: number; // seconds to wait after that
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
function Floater({ kind, ariaLabel, index, show, delay, x, y, size, dim, onNear, onOpen, children }: FloaterProps) {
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
      className="group/obj absolute cursor-pointer rounded-full outline-none transition-[filter] duration-[600ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dashed focus-visible:outline-[rgb(42_39_35/0.6)]"
      style={{ left: x - size / 2, top: y - size / 2, width: size, height: size, filter: dim }}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={show ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
      transition={{ delay, duration: 0.7, ease: EASE_OUT }}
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
