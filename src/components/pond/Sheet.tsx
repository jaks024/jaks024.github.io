"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import type { Branch, Entry } from "@/content";
import { deckle } from "./paint";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (d: string) => {
  const [y, m] = d.split("-");
  return `${MONTHS[Number(m) - 1]} ${y}`;
};
const when = (e: Entry) =>
  e.when ?? (e.end ? `${month(e.date)} – ${e.end === "present" ? "now" : month(e.end)}` : month(e.date));
const host = (href: string) => new URL(href).host;

const EDGE = deckle(17, 3, 0.5);
const TILT = [-3, 2, -1.5, 3, -2, 1.5, -2.5, 2.5, -1];

type Props = { branch: Branch; from: { x: number; y: number }; onClose: () => void };

// A sheet of paper with one part of my life on it. It floats up from the object that opened it.
export function Sheet({ branch, from, onClose }: Props) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);

  return (
    <motion.div data-solid className="fixed inset-0 z-20 grid place-items-center p-4" exit={{ opacity: 1 }}>
      <motion.button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[rgb(22_46_50/0.3)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      />
      <motion.div
        role="dialog"
        aria-modal
        aria-labelledby={`sheet-${branch.id}`}
        className="relative"
        initial={{ x: from.x, y: from.y, scale: 0.2, rotate: 10, opacity: 0 }}
        animate={{ x: 0, y: 0, scale: 1, rotate: -0.8, opacity: 1 }}
        exit={{ x: from.x, y: from.y, scale: 0.2, rotate: 10, opacity: 0 }}
        transition={{ type: "spring", stiffness: 190, damping: 24 }}
      >
        <div style={{ filter: "drop-shadow(12px 18px 18px rgb(18 44 48 / 0.4))" }}>
          <div
            className="paper max-h-[min(86dvh,760px)] w-[min(580px,calc(100vw-32px))] overflow-y-auto px-7 pb-10 pt-8 sm:px-11"
            style={{ clipPath: EDGE }}
          >
            <button
              ref={close}
              type="button"
              onClick={onClose}
              className="float-right -mr-2 -mt-1 cursor-pointer rounded px-2 font-hand text-xl text-muted hover:text-ink"
            >
              close ×
            </button>
            <h2 id={`sheet-${branch.id}`} className="font-serif text-5xl leading-none">
              {branch.title}
            </h2>
            <p className="mt-3 text-lg italic leading-snug text-muted">{branch.summary}</p>
            {branch.stats && (
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 font-hand text-xl text-[rgb(166_70_58)]">
                {branch.stats.map((stat) => (
                  <li key={stat}>{stat}</li>
                ))}
              </ul>
            )}

            {branch.images && (
              <ul className="mt-7 grid grid-cols-3 gap-3 sm:gap-4">
                {branch.images.map((src, i) => (
                  <li key={src} style={{ rotate: `${TILT[i % TILT.length]}deg` }}>
                    <a
                      href={src}
                      target="_blank"
                      rel="noreferrer"
                      className="block bg-white p-1.5 pb-5 shadow-[0_6px_14px_rgb(40_50_50/0.2)] transition-transform duration-200 hover:-translate-y-1 hover:rotate-1"
                    >
                      <Image
                        src={src}
                        alt="Illustration by Jackson Ye"
                        width={240}
                        height={240}
                        className="aspect-square w-full object-cover"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            )}

            <ol className="mt-8 space-y-6 border-t border-[rgb(42_39_35/0.15)] pt-6">
              {[...branch.entries].reverse().map((e) => (
                <li key={e.date + e.title} className="grid gap-x-6 sm:grid-cols-[8.5rem_1fr]">
                  <p className="font-hand text-xl leading-tight text-muted">{when(e)}</p>
                  <div>
                    <h3 className="font-serif text-2xl leading-tight">{e.title}</h3>
                    {e.org && <p className="italic text-muted">{e.org}</p>}
                    {e.detail && <p className="mt-1 text-[17px] leading-relaxed">{e.detail}</p>}
                    {e.href && (
                      <a
                        href={e.href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block font-hand text-xl underline decoration-wavy decoration-1 underline-offset-4 hover:text-[rgb(166_70_58)]"
                      >
                        {host(e.href)} ↗
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
