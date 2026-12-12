"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { type Branch, links, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";
import { when } from "./format";
import { TreeShade } from "./TreeShade";

type Props = {
  open: boolean;
  branch: Branch | null;
  onShow: () => void;
  onHide: () => void;
  show: boolean; // false until the pond is painted
  treeDelay: number; // seconds after that before the tree shadow comes in
  textDelay: number; // and before the text does
};
// Hidden things also take no clicks; visibility switches only once the fade starts.
const SHOWN = "visible opacity-100";
const HIDDEN = "invisible opacity-0";

const FADE = { duration: 0.35, ease: EASE_OUT };
const SWAP = { duration: 0.22, ease: EASE_OUT };
// Links and quiet text buttons are underlined with a bottom border, not a text underline:
// Safari places text underlines (and their text shadow) differently, so on phones they
// sat out of line with the text.
const QUIET = "cursor-pointer border-b border-[#c4bcab]/30 text-xs text-[#c4bcab] transition-colors hover:border-[#eee8da]/60 hover:text-[#eee8da]";

// The panel in the bottom-left corner, in the shadow of a tree. It shows the intro, or the
// part of my life whose object was clicked in the pond. The shadow always stays; "hide"
// folds the text down to its title, with "show" to bring it back.
export function About({ open, branch, onShow, onHide, show, treeDelay, textDelay }: Props) {
  const title = branch ? branch.title : profile.name;
  return (
    <>
      <div
        className={`pointer-events-none absolute inset-0 z-10 transition-[opacity,visibility] duration-1000 ${show ? SHOWN : HIDDEN}`}
        style={{ transitionDelay: `${treeDelay}s` }}
      >
        <TreeShade />
      </div>
      {/* Positioned and layered like the shadow, so the text stays above it while it fades:
          an unpositioned wrapper would drop under the shadow whenever its opacity is below 1. */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 transition-[opacity,visibility] duration-700 ${show ? SHOWN : HIDDEN}`}
        style={{ transitionDelay: `${textDelay}s` }}
      >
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
            <span className="border-b border-[#c4bcab]/30 text-xs text-[#c4bcab]">show</span>
          </button>
        </motion.div>
      )}
      </AnimatePresence>
      </div>
    </>
  );
}

const LINK = "border-b border-[#eee8da]/40 transition-colors hover:border-[#f2b9a6]/60 hover:text-[#f2b9a6]";

function Intro() {
  return (
    <>
      <Links links={links} />
      <p className="mt-4 text-xs text-[#c4bcab]">Click the things floating in the pond to see more.</p>
    </>
  );
}

function Part({ branch }: { branch: Branch }) {
  const [open, setOpen] = useState<string | null>(null); // the picture shown whole, if any
  return (
    <>
      {/* While a picture is open, "back" takes the links' place in the same row, so the
          picture starts right under it and the panel keeps its height. */}
      {(branch.links || branch.images) && (
        <div className="grid *:col-start-1 *:row-start-1">
          {branch.links ? (
            <div aria-hidden={!!open} className={`transition-opacity duration-200 ${open ? "pointer-events-none opacity-0" : ""}`}>
              <Links links={branch.links} />
            </div>
          ) : (
            <div className="mb-3 h-5" />
          )}
          {open && (
            <button type="button" onClick={() => setOpen(null)} className={`self-start justify-self-start ${QUIET}`} autoFocus>
              back
            </button>
          )}
        </div>
      )}
      {branch.images && <Gallery images={branch.images} open={open} setOpen={setOpen} />}
      {branch.note && <Note branch={branch} />}
      {branch.entries.length > 0 && (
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
      )}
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

function Links({ links }: { links: { label: string; href: string }[] }) {
  return (
    <nav className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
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
  );
}

// The art: a grid of small square prints. Clicking one swaps the grid for the whole
// picture; "back" (or Escape) brings the grid back.
type GalleryProps = { images: string[]; open: string | null; setOpen: (src: string | null) => void };
function Gallery({ images, open, setOpen }: GalleryProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  return (
    // One fixed height for the grid and the open picture, so the panel never changes size.
    <div className="h-[calc(42dvh-7rem)] sm:h-[calc(min(55dvh,460px)-8.5rem)]">
    <AnimatePresence mode="wait" initial={false}>
      {open ? (
        <motion.figure
          key="full"
          className="about-scroll h-full overflow-y-auto"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={SWAP}
        >
          {/* The whole width of the panel; a tall picture scrolls. */}
          <a href={open} target="_blank" rel="noreferrer" className="block">
            <Image src={open} alt="Illustration by Jackson Ye" width={1600} height={1600} className="h-auto w-full" />
          </a>
        </motion.figure>
      ) : (
        <motion.ul
          key="grid"
          className="about-scroll grid h-full grid-cols-3 content-start gap-2 overflow-y-auto pr-2"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={SWAP}
        >
          {images.map((src) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setOpen(src)}
                aria-label="Show this picture"
                className="block w-full cursor-pointer overflow-hidden rounded-sm"
              >
                <Image
                  src={src.replace("/art/", "/art/thumbs/")}
                  alt="Illustration by Jackson Ye"
                  width={160}
                  height={160}
                  className="aspect-square w-full object-cover transition-transform duration-300 hover:scale-105"
                />
              </button>
            </li>
          ))}
        </motion.ul>
      )}
    </AnimatePresence>
    </div>
  );
}
