"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { type Branch, branches, links, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { PondLife } from "./life";
import { deckle } from "./paint";
import { makeLayout, paintObject, paintSurface, paintWater } from "./scene";
import { Sheet } from "./Sheet";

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
const PAPER_EDGE = deckle(3);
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
  const surface = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const life = useRef<PondLife | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState<string | null>(null);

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
    paintSurface(prep(surface.current!), layout);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pond = new PondLife(layout, prep(under.current!), prep(top.current!), dpr, still);
    life.current = pond;
    pond.start();
    box.current!.dataset.ready = "true";
    return () => {
      pond.stop();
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
        <canvas ref={surface} aria-hidden className={CANVAS} />
        <canvas ref={top} aria-hidden className={CANVAS} />

        {layout &&
          branches.map((b, i) => (
            <Floater
              key={b.id}
              branch={b}
              index={i}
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

        <Card />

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

// The sheet of paper floating in the middle, with who I am and how to reach me.
function Card() {
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
      <motion.div
        data-solid
        className="pointer-events-auto"
        initial={{ opacity: 0, scale: 0.94, rotate: -4 }}
        animate={{ opacity: 1, scale: 1, rotate: [-1.8, -0.4], y: [-3, 3] }}
        transition={{
          opacity: { duration: 0.9, ease: EASE_OUT },
          scale: { duration: 0.9, ease: EASE_OUT },
          rotate: { duration: 7, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" },
          y: { duration: 5.5, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" },
        }}
      >
        <div style={{ filter: "drop-shadow(10px 16px 14px rgb(18 44 48 / 0.38))" }}>
          <div
            className="paper w-[min(380px,calc(100vw-56px))] px-6 pb-6 pt-5 sm:px-10 sm:pb-8 sm:pt-7"
            style={{ clipPath: PAPER_EDGE }}
          >
            <p className="font-hand text-lg text-muted sm:text-xl">hello, I&apos;m</p>
            <h1 className="font-serif text-[2.75rem] leading-none sm:text-6xl">{profile.name}</h1>
            <ul className="mt-2 text-base italic leading-snug sm:mt-3 sm:text-lg">
              {profile.roles.map((role) => (
                <li key={role}>{role}</li>
              ))}
            </ul>
            <p className="mt-3 text-[15px] leading-relaxed text-muted sm:mt-4 sm:text-[17px]">{profile.bio}</p>
            <nav className="mt-4 flex flex-wrap gap-x-4 gap-y-0 font-hand text-xl sm:mt-5 sm:gap-x-5 sm:text-2xl">
              {links.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  target={link.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel="noreferrer"
                  className="underline decoration-wavy decoration-1 underline-offset-4 transition-colors hover:text-[rgb(166_70_58)]"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <p className="mt-5 font-hand text-lg leading-tight text-muted sm:mt-6 [@media(max-height:700px)]:hidden">
              Fish out anything floating in the pond to read more.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

type FloaterProps = {
  branch: Branch;
  index: number;
  x: number;
  y: number;
  size: number;
  onNear: () => void;
  onOpen: (el: HTMLElement) => void;
};

// One object bobbing on the water. Hovering stirs the water; clicking opens its sheet.
function Floater({ branch, index, x, y, size, onNear, onOpen }: FloaterProps) {
  const art = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = art.current!;
    const dpr = dprOf();
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintObject(ctx, branch.object, size);
  }, [branch.object, size]);

  return (
    <motion.button
      type="button"
      onClick={(e) => onOpen(e.currentTarget)}
      onPointerEnter={onNear}
      onFocus={onNear}
      aria-label={`Open ${branch.title}`}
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
        <canvas
          ref={art}
          className="size-full transition-transform duration-300 ease-out group-hover/obj:scale-110"
          style={{ width: size, height: size }}
        />
      </motion.span>
      <span className="hand-label absolute left-1/2 top-[88%] -translate-x-1/2 whitespace-nowrap font-hand text-2xl leading-none text-ink transition-transform duration-300 group-hover/obj:-translate-y-0.5">
        {branch.label}
      </span>
    </motion.button>
  );
}
