"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { links, profile } from "@/content";
import { NAME_DOT_Y } from "@/lib/timeline";
import { EASE_OUT } from "@/lib/motion";

type Props = { width: number; touch: boolean; reduceMotion: boolean };

const NAME_TOP = NAME_DOT_Y - 150; // top of the name block
const NAME_MID = NAME_TOP + 55; // about the middle of the name and its three role lines
// The four links sit on the diagonals, clear of the name and of the seed dot below it.
const ANGLES = [-45, 45, 135, -135].map((deg) => (deg * Math.PI) / 180);

// The name and the seed dot. Clicking either reveals four link dots on a circle
// around the name. They stay until a second click, a click elsewhere, or Escape.
export function NameNode({ width, touch, reduceMotion }: Props) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const [hot, setHot] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const toggle = (next = !open) => {
    setOpen(next);
    if (next) setSeen(true);
  };

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const radius = Math.min(170, width / 2 - 60);
  const hover = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setHot(true),
    onPointerLeave: () => setHot(false),
  };
  const fast = reduceMotion ? { duration: 0 } : null;

  return (
    <div
      ref={root}
      className="pointer-events-none absolute inset-x-0 top-0"
      style={{ height: NAME_DOT_Y + 90 }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <motion.button
        type="button"
        onClick={() => toggle()}
        {...hover}
        aria-expanded={open}
        aria-label={`${profile.name}: ${open ? "hide" : "show"} links`}
        className="pointer-events-auto absolute left-1/2 z-[1] -translate-x-1/2 cursor-pointer rounded-md text-left outline-offset-4"
        style={{ top: NAME_TOP }}
        initial={reduceMotion ? false : { opacity: 0, y: 10, filter: "blur(8px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.7, ease: EASE_OUT }}
      >
        <span className="block whitespace-nowrap text-3xl font-semibold tracking-tight sm:text-4xl">{profile.name}</span>
        <span className="mt-2 block font-mono text-[10px] uppercase leading-[1.6] tracking-[0.18em] text-muted">
          {profile.roles.map((role) => (
            <span key={role} className="block">
              {role}
            </span>
          ))}
        </span>
      </motion.button>

      {/* The circle the links sit on, centered on the name block. */}
      <div className="absolute left-1/2" style={{ top: NAME_MID }}>
        <svg className="absolute left-0 top-0 overflow-visible" width={1} height={1} aria-hidden>
          <motion.circle
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="1 5"
            initial={false}
            animate={{ opacity: open ? 0.35 : 0, scale: open ? 1 : 0.8 }}
            transition={fast ?? { duration: open ? 0.4 : 0.15, ease: EASE_OUT }}
          />
        </svg>
        {links.map((link, i) => {
          const a = ANGLES[i];
          const x = Math.cos(a) * radius;
          const y = Math.sin(a) * radius;
          const right = x > 0;
          return (
            <motion.a
              key={link.href}
              href={link.href}
              target={link.href.startsWith("mailto:") ? undefined : "_blank"}
              rel="noreferrer"
              onFocus={() => toggle(true)}
              className="group absolute size-0"
              style={{ left: x, top: y, pointerEvents: open ? "auto" : "none" }}
              initial={false}
              animate={{ opacity: open ? 1 : 0, scale: open ? 1 : 0.4 }}
              transition={
                fast ??
                (open
                  ? { type: "spring", stiffness: 420, damping: 24, delay: 0.08 + i * 0.06 }
                  : { duration: 0.12, ease: EASE_OUT })
              }
            >
              {/* A larger, invisible target around the dot and its label. */}
              <span className={`absolute -top-4 h-8 w-28 ${right ? "-left-4" : "-right-4"}`} />
              <span className="absolute -left-1 -top-1 size-2 rounded-full bg-ink transition-transform duration-150 group-hover:scale-150" />
              <span
                className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-sm font-medium group-hover:underline ${
                  right ? "left-3" : "right-3"
                }`}
              >
                {link.label}
              </span>
            </motion.a>
          );
        })}
      </div>

      {/* The seed dot, with a pulse that hints it can be opened. */}
      <div className="absolute left-1/2" style={{ top: NAME_DOT_Y }}>
        {!seen && !reduceMotion && (
          <span className="pulse absolute -left-[5px] -top-[5px] size-[10px] rounded-full bg-ink" />
        )}
        <motion.span
          className="absolute -left-[5px] -top-[5px] block size-[10px] rounded-full bg-ink"
          initial={reduceMotion ? false : { scale: 0 }}
          animate={{ scale: open ? 1.5 : hot ? 1.3 : 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 26, delay: open || hot ? 0 : 0.35 }}
        />
        {/* A larger, invisible target around the small dot. */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={() => toggle()}
          {...hover}
          className="pointer-events-auto absolute -left-5 -top-5 size-10 cursor-pointer rounded-full"
        />
        <motion.span
          className="absolute left-4 top-[-7px] whitespace-nowrap font-mono text-[10px] text-muted"
          initial={{ opacity: 0 }}
          animate={{ opacity: seen ? 0 : 1 }}
          transition={{ duration: 0.3, delay: seen ? 0 : 1.6 }}
        >
          {touch ? "← tap my name" : "← click my name"}
        </motion.span>
      </div>
    </div>
  );
}
