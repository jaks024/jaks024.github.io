"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { type Branch, links, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { when } from "./format";
import { TreeShade } from "./TreeShade";

type Props = { open: boolean; branch: Branch | null; onShow: () => void; onHide: () => void };

const FADE = { duration: 0.35, ease: EASE_OUT };
const SWAP = { duration: 0.22, ease: EASE_OUT };
// A quiet text button, like the links: no box, just lighter on hover.
const QUIET = "cursor-pointer text-xs text-[#c4bcab] underline decoration-[#c4bcab]/30 underline-offset-4 transition-colors hover:text-[#eee8da] hover:decoration-[#eee8da]/60";

// The panel in the bottom-left corner, in the shadow of a tree. It shows the intro, or the
// part of my life whose object was clicked in the pond. The shadow always stays; "hide"
// folds the text down to its title, with "show" to bring it back.
export function About({ open, branch, onShow, onHide }: Props) {
  const title = branch ? branch.title : profile.name;
  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-10">
        <TreeShade />
      </div>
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
          <motion.section
            data-solid
            aria-label={title}
            aria-live="polite"
            className="about-text pointer-events-auto absolute bottom-0 left-0 flex max-h-[42dvh] w-full flex-col px-6 pb-5 pt-3 text-[#eee8da] sm:max-h-[min(55dvh,460px)] sm:w-[400px] sm:px-9 sm:pb-8"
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
                <div className="flex items-center justify-between gap-4">
                  <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
                  <button type="button" onClick={onHide} className={`shrink-0 ${QUIET}`}>
                    hide
                  </button>
                </div>
                <div className="about-scroll mt-2 overflow-y-auto pb-2 pr-3 text-sm leading-snug">
                  {branch ? <Part branch={branch} /> : <Intro />}
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.section>
        </motion.div>
      ) : (
        <motion.div
          key="pill"
          className="pointer-events-none absolute inset-0 z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
        >
          <button
            type="button"
            data-solid
            onClick={onShow}
            className="about-text pointer-events-auto absolute bottom-6 left-6 cursor-pointer text-left text-[#eee8da] sm:bottom-8 sm:left-8"
          >
            <span className="block text-base font-semibold tracking-tight">{branch ? branch.title : profile.name}</span>
            <span className="text-xs text-[#c4bcab] underline decoration-[#c4bcab]/30 underline-offset-4">show</span>
          </button>
        </motion.div>
      )}
      </AnimatePresence>
    </>
  );
}

const LINK = "underline decoration-[#eee8da]/40 underline-offset-4 transition-colors hover:text-[#f2b9a6]";

function Intro() {
  return (
    <>
      <nav className="flex flex-wrap gap-x-4 gap-y-1">
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target={link.href.startsWith("mailto:") ? undefined : "_blank"}
            rel="noreferrer"
            className={LINK}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <p className="mt-4 text-xs text-[#c4bcab]">Click the things floating in the pond to see more.</p>
    </>
  );
}

function Part({ branch }: { branch: Branch }) {
  return (
    <>
      {branch.images && (
        <ul className="mb-4 grid grid-cols-3 gap-2">
          {branch.images.map((src) => (
            <li key={src}>
              <a href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-sm">
                {/* A small square thumbnail; the link opens the full picture. */}
                <Image
                  src={src.replace("/art/", "/art/thumbs/")}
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
      {branch.note && <Note branch={branch} />}
      <ul className="space-y-1.5 leading-snug">
        {[...branch.entries].reverse().map((e) => (
          <li key={(e.date ?? "") + e.title}>
            {e.href ? (
              <a href={e.href} target="_blank" rel="noreferrer" className={LINK}>
                {e.title}
              </a>
            ) : (
              e.title
            )}
            {(e.org || when(e)) && (
              <span className="block text-xs text-[#c4bcab]">{[e.org, when(e)].filter(Boolean).join(" · ")}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

// The part's note, with its link text (if any) turned into a link.
function Note({ branch }: { branch: Branch }) {
  const { note = "", noteLink } = branch;
  const at = noteLink ? note.indexOf(noteLink.text) : -1;
  return (
    <p className="mb-3">
      {at < 0 ? (
        note
      ) : (
        <>
          {note.slice(0, at)}
          <a href={noteLink!.href} target="_blank" rel="noreferrer" className={LINK}>
            {noteLink!.text}
          </a>
          {note.slice(at + noteLink!.text.length)}
        </>
      )}
    </p>
  );
}
