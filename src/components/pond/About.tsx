"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { type Branch, links, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { host, when } from "./format";

type Props = { open: boolean; branch: Branch | null; onShow: () => void; onHide: () => void };

const FADE = { duration: 0.35, ease: EASE_OUT };
const SWAP = { duration: 0.22, ease: EASE_OUT };

// The panel in the bottom-left corner, on a dark wash. It shows the intro, or the part of
// my life whose object was clicked in the pond. "show pond" folds it into a small button.
export function About({ open, branch, onShow, onHide }: Props) {
  const title = branch ? branch.title : profile.name;
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          key="about"
          className="pointer-events-none absolute inset-0 z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
        >
          <div className="about-shade absolute inset-0" />
          <motion.section
            data-solid
            aria-label={title}
            aria-live="polite"
            className="about-text pointer-events-auto absolute bottom-0 left-0 flex max-h-[52dvh] w-full flex-col px-6 pb-5 pt-3 text-[#eee8da] sm:max-h-[min(72dvh,640px)] sm:w-[460px] sm:px-10 sm:pb-9"
            initial={{ y: 16 }}
            animate={{ y: 0 }}
            exit={{ y: 16 }}
            transition={FADE}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={branch?.id ?? "me"}
                className="flex min-h-0 flex-col"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={SWAP}
              >
                <div className="flex items-end justify-between gap-4">
                  <h1 className="font-serif text-4xl leading-none sm:text-5xl">{title}</h1>
                  <button
                    type="button"
                    onClick={onHide}
                    className="mb-1 shrink-0 cursor-pointer rounded-full border border-[#eee8da]/30 px-3 py-1 font-hand text-lg leading-none transition-colors hover:bg-[#eee8da]/10"
                  >
                    show pond
                  </button>
                </div>
                <div className="about-scroll mt-2 overflow-y-auto pb-2 pr-3 pt-2 text-[15px] leading-relaxed sm:text-base">
                  {branch ? <Part branch={branch} /> : <Intro />}
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.section>
        </motion.div>
      ) : (
        <motion.button
          key="pill"
          type="button"
          data-solid
          onClick={onShow}
          className="absolute bottom-5 left-5 z-10 cursor-pointer rounded-full bg-[rgb(12_24_26/0.82)] px-5 py-2 font-hand text-xl text-[#eee8da] shadow-[0_8px_24px_rgb(12_24_26/0.3)] transition-colors hover:bg-[rgb(12_24_26/0.92)]"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={FADE}
        >
          {branch ? branch.title.toLowerCase() : "about me"}
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function Intro() {
  return (
    <>
      <p className="italic text-[#d6cebd]">{profile.roles.join(" · ")}</p>
      <p className="mt-2 text-[#cfc7b5]">{profile.bio}</p>
      <nav className="mt-3 flex flex-wrap gap-x-4 font-hand text-xl">
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target={link.href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noreferrer"
            className="underline decoration-[#eee8da]/40 underline-offset-4 transition-colors hover:text-[#f2b9a6]"
          >
            {link.label}
          </a>
        ))}
      </nav>
      <p className="mt-6 font-hand text-lg text-[#a9a190]">Click the things floating in the pond to see each part of my life.</p>
    </>
  );
}

function Part({ branch }: { branch: Branch }) {
  return (
    <>
      <p className="italic text-[#d6cebd]">{branch.summary}</p>
      {branch.stats && (
        <ul className="mt-2 flex flex-wrap gap-x-4 font-hand text-lg text-[#f2b9a6]">
          {branch.stats.map((stat) => (
            <li key={stat}>{stat}</li>
          ))}
        </ul>
      )}
      {branch.images && (
        <ul className="mt-4 grid grid-cols-3 gap-2">
          {branch.images.map((src) => (
            <li key={src}>
              <a href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-sm">
                <Image
                  src={src}
                  alt="Illustration by Jackson Ye"
                  width={160}
                  height={160}
                  className="aspect-square w-full object-cover transition-transform duration-300 hover:scale-105"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
      <ol className="mt-5 space-y-3">
        {[...branch.entries].reverse().map((e) => (
          <li key={e.date + e.title}>
            <p className="font-hand text-base leading-tight text-[#a9a190]">{when(e)}</p>
            <p className="font-medium">
              {e.title}
              {e.org && <span className="font-normal italic text-[#cfc7b5]">, {e.org}</span>}
            </p>
            {e.detail && <p className="text-[#cfc7b5]">{e.detail}</p>}
            {e.href && (
              <a
                href={e.href}
                target="_blank"
                rel="noreferrer"
                className="font-hand text-lg underline decoration-[#eee8da]/40 underline-offset-4 hover:text-[#f2b9a6]"
              >
                {host(e.href)} ↗
              </a>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
