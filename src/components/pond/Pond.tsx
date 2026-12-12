"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { type PondObject, branches, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { About } from "./About";
import { PondLife } from "./life";
import { NOTE_TILT, makeLayout, paintObject, paintSurface, paintWater } from "./scene";
import { Sheet } from "./Sheet";
import { WaterSurface } from "./waterGL";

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
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [about, setAbout] = useState(true);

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
    paintWater(prep(water.current!), layout);
    const roots = paintSurface(
      { pads: prep(pads.current!), rocks: prep(rocks.current!), plants: prep(plants.current!), grass: prep(grass.current!) },
      layout,
    );
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pond = new PondLife(layout, prep(under.current!), prep(top.current!), dpr, still);
    life.current = pond;

    // The WebGL water shows the painting and the fish through moving water, with the
    // pads and plants moving in the wind. The 2D canvases stay as its sources, and come
    // back if WebGL is missing or lost.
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
    const surfaceGL = still ? null : WaterSurface.create(gl, layout, sources, roots, dpr);
    flat(!surfaceGL);
    pond.attach(surfaceGL);
    const onLost = () => {
      pond.attach(null);
      flat(true);
    };
    gl.addEventListener("webglcontextlost", onLost);

    pond.start();
    box.current!.dataset.ready = "true";
    return () => {
      pond.stop();
      gl.removeEventListener("webglcontextlost", onLost);
      surfaceGL?.dispose();
      life.current = null;
    };
  }, [layout]);

  const close = () => {
    setOpen(null);
    opener.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      opener.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const current = branches.findIndex((b) => b.id === open);

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={box}
        className="group fixed inset-0 overflow-hidden bg-paper"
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
            onNear={() => life.current?.ripple(layout.note.x, layout.note.y, layout.objectSize * 0.8)}
            onOpen={() => setAbout(true)}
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
              onNear={() => life.current?.ripple(layout.spots[i].x, layout.spots[i].y, layout.objectSize * 0.75)}
              onOpen={(el) => {
                opener.current = el;
                setOpen(b.id);
              }}
            />
          ))}

        <About open={about} onShow={() => setAbout(true)} onHide={() => setAbout(false)} />

        <AnimatePresence>
          {layout && current >= 0 && (
            <Sheet
              key={branches[current].id}
              branch={branches[current]}
              from={{ x: layout.spots[current].x - layout.w / 2, y: layout.spots[current].y - layout.h / 2 }}
              onClose={close}
            />
          )}
        </AnimatePresence>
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
  onNear: () => void;
  onOpen: (el: HTMLElement) => void;
  children?: React.ReactNode;
};

// One object bobbing on the water. Hovering stirs the water; clicking opens its sheet.
function Floater({ kind, ariaLabel, index, x, y, size, onNear, onOpen, children }: FloaterProps) {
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
      onClick={(e) => onOpen(e.currentTarget)}
      onPointerEnter={onNear}
      onFocus={onNear}
      aria-label={ariaLabel}
      className="group/obj absolute cursor-pointer rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dashed focus-visible:outline-[rgb(42_39_35/0.6)]"
      style={{ left: x - size / 2, top: y - size / 2, width: size, height: size }}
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
