"use client";

import { motion, useReducedMotion } from "motion/react";
import { NOW, links, profile } from "@/content";
import { EASE_OUT } from "@/lib/motion";

// Where all the lines end: one line down from the "now" dot into a way to reach me.
export function Contact() {
  const reduce = useReducedMotion() ?? false;
  const inView = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 10 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "0px 0px -10% 0px" },
    transition: { duration: 0.5, delay, ease: EASE_OUT },
  });

  return (
    <section className="flex flex-col items-center px-6 pb-24 text-center">
      <motion.div
        className="h-24 w-px origin-top bg-ink"
        initial={reduce ? false : { scaleY: 0 }}
        whileInView={{ scaleY: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, ease: EASE_OUT }}
      />
      <motion.h2 className="mt-8 text-4xl font-semibold tracking-tight sm:text-5xl" {...inView(0.1)}>
        Contact me
      </motion.h2>
      <motion.p className="mt-3 max-w-md text-sm text-muted" {...inView(0.18)}>
        I am happy to chat about anything: engineering, art tools, commissions or climbing.
      </motion.p>
      <motion.a
        href={`mailto:${profile.email}`}
        className="group relative mt-8 text-lg font-medium sm:text-2xl"
        {...inView(0.26)}
      >
        {profile.email}
        <span className="absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 bg-ink transition-transform duration-200 ease-out group-hover:scale-x-100" />
      </motion.a>
      <motion.ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em]" {...inView(0.34)}>
        {links
          .filter((l) => !l.href.startsWith("mailto:"))
          .map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer" className="text-muted transition-colors duration-150 hover:text-ink">
                {link.label} ↗
              </a>
            </li>
          ))}
      </motion.ul>
      <p className="mt-24 font-mono text-[10px] text-muted">© {NOW.slice(0, 4)} {profile.name}</p>
    </section>
  );
}
