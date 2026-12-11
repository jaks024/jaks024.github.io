"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { links, profile } from "@/content";
import { NAME_DOT_Y } from "@/lib/timeline";
import { EASE_OUT } from "@/lib/motion";

type Props = { width: number; touch: boolean; reduceMotion: boolean };

// The name and the seed dot. Clicking either sprouts links; they stay until closed.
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

  const dx = Math.max(110, Math.min(220, width / 2 - 76));
  const ends = [
    { x: -dx, y: -10 },
    { x: -dx * 0.78, y: 50 },
    { x: dx * 0.78, y: 50 },
    { x: dx, y: -10 },
  ];
  const instant = { duration: 0 };
  const hover = {
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setHot(true),
    onPointerLeave: () => setHot(false),
  };

  return (
    <div
      ref={root}
      className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2"
      style={{ width: dx * 2 + 200, height: NAME_DOT_Y + 90 }}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <motion.button
        type="button"
        onClick={() => toggle()}
        {...hover}
        aria-expanded={open}
        aria-label={`${profile.name}: ${open ? "hide" : "show"} links`}
        className="pointer-events-auto absolute left-1/2 w-[min(92vw,40rem)] -translate-x-1/2 cursor-pointer rounded-md text-center outline-offset-4"
        style={{ top: NAME_DOT_Y - 118 }}
        initial={reduceMotion ? false : { opacity: 0, y: 10, filter: "blur(8px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ duration: 0.7, ease: EASE_OUT }}
      >
        <span className="block text-3xl font-semibold tracking-tight sm:text-4xl">{profile.name}</span>
        <span className="mx-auto mt-2 block max-w-[30ch] font-mono text-[10px] uppercase tracking-[0.14em] text-muted sm:max-w-none sm:tracking-[0.18em]">
          {profile.tagline}
        </span>
      </motion.button>

      {/* The dot, with a pulse that hints it can be opened. */}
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

        <svg className="absolute left-0 top-0 overflow-visible" width={1} height={1} aria-hidden>
          {ends.map((p, i) => (
            <motion.path
              key={i}
              d={`M 0 0 C ${p.x * 0.45} 0, ${p.x * 0.55} ${p.y}, ${p.x} ${p.y}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.25}
              initial={false}
              animate={{ pathLength: open ? 1 : 0, opacity: open ? 1 : 0 }}
              transition={
                reduceMotion
                  ? instant
                  : { duration: open ? 0.35 : 0.15, ease: EASE_OUT, delay: open ? i * 0.04 : 0 }
              }
            />
          ))}
        </svg>

        {links.map((link, i) => {
          const p = ends[i];
          const left = p.x < 0;
          return (
            <a
              key={link.href}
              href={link.href}
              target={link.href.startsWith("mailto:") ? undefined : "_blank"}
              rel="noreferrer"
              onFocus={() => toggle(true)}
              className="absolute whitespace-nowrap text-sm font-medium"
              style={{
                left: p.x,
                top: p.y,
                transform: `translate(${left ? "-100%" : "0"}, -50%)`,
                pointerEvents: open ? "auto" : "none",
              }}
            >
              <motion.span
                className={`flex items-center gap-2 px-1 py-2 hover:underline ${left ? "flex-row-reverse" : ""}`}
                style={{ marginLeft: left ? 0 : -4, marginRight: left ? -4 : 0 }}
                initial={false}
                animate={{ opacity: open ? 1 : 0, x: open ? 0 : left ? 8 : -8 }}
                transition={
                  reduceMotion
                    ? instant
                    : { duration: open ? 0.25 : 0.12, ease: EASE_OUT, delay: open ? 0.15 + i * 0.04 : 0 }
                }
              >
                <span className="size-[6px] shrink-0 rounded-full bg-ink" />
                {link.label}
              </motion.span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
