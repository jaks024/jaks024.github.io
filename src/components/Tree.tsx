"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  type MotionValue,
} from "motion/react";
import { branches, type Branch } from "@/content";
import {
  ENTRY_GAP,
  NAME_DOT_Y,
  SPLIT_Y,
  branchPath,
  buildLayout,
  focusArea,
  targetStrands,
  when,
  type Placed,
} from "@/lib/timeline";
import { EASE_OUT, LAYOUT_SPRING } from "@/lib/motion";
import { useBind } from "@/lib/useBind";
import { Dither } from "./Dither";
import { NameNode } from "./NameNode";

const layout = buildLayout(branches);
const FAR = 1e6;

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function Tree() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [hinted, setHinted] = useState(false);
  const touch = useMedia("(hover: none)");
  const reduce = useReducedMotion() ?? false;
  const mobile = width > 0 && width < 640;
  const widthMV = useMotionValue(0);
  const clearTimer = useRef<number>(undefined);

  // Page geometry, read on resize only, so scrolling never forces layout.
  const geo = useRef({ top: 0, docHeight: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      setWidth(w);
      widthMV.set(w);
      geo.current = {
        top: el.getBoundingClientRect().top + window.scrollY,
        docHeight: document.documentElement.scrollHeight,
      };
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [widthMV]);

  // The lines draw down as the page scrolls. On load, an intro draws the first screen.
  const { scrollY } = useScroll();
  const intro = useMotionValue(NAME_DOT_Y);
  useEffect(() => {
    if (reduce) return intro.set(FAR);
    const target = window.innerHeight * 0.82 - geo.current.top;
    const controls = animate(intro, Math.max(target, SPLIT_Y + 80), {
      duration: 1.5,
      delay: 0.45,
      ease: EASE_OUT,
    });
    controls.then(() => intro.set(FAR));
    return () => controls.stop();
  }, [intro, reduce]);
  // A plain value, set by hand: values derived from it then update reliably.
  const reveal = useMotionValue(NAME_DOT_Y);
  useEffect(() => {
    const update = () => {
      const { top, docHeight } = geo.current;
      const s = scrollY.get();
      const atBottom = s + window.innerHeight >= docHeight - 4;
      const byScroll = atBottom ? FAR : s + window.innerHeight * 0.82 - top;
      reveal.set(Math.min(intro.get(), byScroll));
    };
    const offScroll = scrollY.on("change", update);
    const offIntro = intro.on("change", update);
    update();
    return () => {
      offScroll();
      offIntro();
    };
  }, [scrollY, intro, reveal]);

  const setFocusTo = (i: number | null) => {
    window.clearTimeout(clearTimer.current);
    setFocus(i);
    if (i !== null) setHinted(true);
  };
  const scheduleClear = () => {
    window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => setFocus(null), 260);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocus(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const nearest = (x: number) => {
    let best = 0;
    let dist = Infinity;
    branches.forEach((_, i) => {
      if (i === focus) return;
      const d = Math.abs(targetStrands(i, focus, mobile)[0] * width - x);
      if (d < dist) [best, dist] = [i, d];
    });
    return { best, dist };
  };
  const local = (e: React.PointerEvent | React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const inTimeBand = (y: number) => y > SPLIT_Y - 40 && y < layout.straightEnd + 60;
  const inFocusArea = (x: number) => {
    const { left, right } = focusArea(mobile);
    return focus !== null && x > left * width - 16 && x < right * width + 16;
  };

  // Mouse: a line takes focus when the pointer comes near it.
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || !width) return;
    const { x, y } = local(e);
    if (!inTimeBand(y)) return scheduleClear();
    window.clearTimeout(clearTimer.current);
    if (inFocusArea(x)) return;
    const { best, dist } = nearest(x);
    const threshold = focus === null ? Math.min(64, width * 0.1) : 18;
    if (dist <= threshold && best !== focus) setFocusTo(best);
  };

  // Touch: tap a line to focus it, tap it again to let go.
  const onClick = (e: React.MouseEvent) => {
    if (!touch || !width) return;
    const { x, y } = local(e);
    if (!inTimeBand(y) || inFocusArea(x)) return;
    const { best, dist } = nearest(x);
    if (dist <= width * 0.11) setFocusTo(best === focus ? null : best);
    else setFocusTo(null);
  };

  const area = focusArea(mobile);
  const focused = focus === null ? null : branches[focus];
  const maskSolid = useRef<SVGRectElement>(null);
  const maskEdge = useRef<SVGRectElement>(null);
  const nowDot = useRef<SVGGElement>(null);
  useBind([reveal], ([r]) => {
    maskSolid.current?.setAttribute("height", String(Math.max(0, r + 200)));
    maskEdge.current?.setAttribute("y", String(r));
    if (nowDot.current) nowDot.current.style.opacity = r >= layout.bottomDot - 8 ? "1" : "0";
  });

  return (
    <div
      ref={ref}
      className="relative mx-auto w-full max-w-6xl text-ink"
      style={{ height: layout.height }}
      onPointerMove={onPointerMove}
      onPointerLeave={(e) => e.pointerType !== "touch" && scheduleClear()}
      onClick={onClick}
    >
      {width > 0 && (
        <svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={width}
          height={layout.height}
          aria-hidden
        >
          <defs>
            <linearGradient id="reveal-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="white" />
              <stop offset="1" stopColor="black" />
            </linearGradient>
            <mask id="reveal" maskUnits="userSpaceOnUse" x={-4000} y={-200} width={12000} height={40000}>
              <rect ref={maskSolid} x={-4000} y={-200} width={12000} height={0} fill="white" />
              <rect ref={maskEdge} x={-4000} y={0} width={12000} height={90} fill="url(#reveal-fade)" />
            </mask>
          </defs>
          <g
            mask="url(#reveal)"
            className="transition-opacity duration-200"
            style={{ opacity: mobile && focus !== null ? 0 : 1 }}
          >
            {layout.years.map(({ year, y }) => (
              <g key={year}>
                <line x1={0} x2={width} y1={y} y2={y} stroke="currentColor" strokeOpacity={0.09} strokeDasharray="2 6" />
                <text x={0} y={y - 8} className="fill-muted font-mono text-[10px]">
                  {year}
                </text>
              </g>
            ))}
          </g>
          <g ref={nowDot} className="transition-opacity duration-300" style={{ opacity: 0 }}>
            <circle cx={width / 2} cy={layout.bottomDot} r={5} fill="currentColor" />
            <text x={width / 2 + 14} y={layout.bottomDot + 4} className="fill-muted font-mono text-[10px]">
              now
            </text>
          </g>
        </svg>
      )}

      {branches.map((branch, i) => (
        <BranchView
          key={branch.id}
          branch={branch}
          placed={layout.branches[i]}
          target={targetStrands(i, focus, mobile)}
          width={width}
          widthMV={widthMV}
          reveal={reveal}
          mobile={mobile}
          state={focus === null ? "idle" : focus === i ? "focused" : "pushed"}
          reduce={reduce}
          onSelect={() => setFocusTo(focus === i ? null : i)}
        />
      ))}

      <motion.p
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-muted"
        style={{ top: SPLIT_Y + 34 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: hinted ? 0 : 1 }}
        transition={{ duration: 0.3, delay: hinted ? 0 : 2 }}
      >
        {touch ? "tap a line" : "hover a line"}
      </motion.p>

      <AnimatePresence>
        {focused && focus !== null && (
          <FocusPanel
            key={focused.id}
            branch={focused}
            placed={layout.branches[focus]}
            left={area.left}
            right={area.right}
            reduce={reduce}
          />
        )}
      </AnimatePresence>

      <NameNode width={width || 1200} touch={touch} reduceMotion={reduce} />
    </div>
  );
}

type BranchProps = {
  branch: Branch;
  placed: Placed[];
  target: [number, number];
  width: number;
  widthMV: MotionValue<number>;
  reveal: MotionValue<number>;
  mobile: boolean;
  state: "idle" | "focused" | "pushed";
  reduce: boolean;
  onSelect: () => void;
};

function BranchView({ branch, placed, target, width, widthMV, reveal, mobile, state, reduce, onSelect }: BranchProps) {
  const [targetL, targetR] = target;
  const fracL = useSpring(targetL, LAYOUT_SPRING);
  const fracR = useSpring(targetR, LAYOUT_SPRING);
  const lastMobile = useRef(mobile);
  useEffect(() => {
    // A breakpoint change is not a user action: move there at once.
    const now = reduce || lastMobile.current !== mobile;
    for (const [spring, to] of [[fracL, targetL], [fracR, targetR]] as const) {
      if (now) spring.jump(to);
      else spring.set(to);
    }
    lastMobile.current = mobile;
  }, [targetL, targetR, mobile, reduce, fracL, fracR]);

  const right = useRef<SVGGElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const [initialLeft] = useState(() => `${targetL * 100}%`);
  useBind([fracL, fracR, widthMV], ([l, r, w]) => {
    if (column.current) column.current.style.left = `${l * 100}%`;
    // Closed, the right strand lies on the left one: hide it so the line is not drawn twice.
    if (right.current) right.current.style.opacity = Math.abs(r - l) * w < 0.5 ? "0" : "1";
  });

  const focused = state === "focused";
  const fade = { duration: reduce ? 0 : 0.2, ease: EASE_OUT };
  const compactWidth = Math.max(80, (width || 1200) * 0.2 - 30);

  return (
    <>
      {width > 0 && (
        <motion.svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={width}
          height={layout.height}
          aria-hidden
          animate={{ opacity: state === "pushed" ? 0.4 : 1 }}
          transition={fade}
        >
          <Strand frac={fracL} widthMV={widthMV} reveal={reveal} placed={placed} side={1} focused={focused} fade={fade} />
          <g ref={right}>
            <Strand frac={fracR} widthMV={widthMV} reveal={reveal} placed={placed} side={-1} focused={focused} fade={fade} />
          </g>
        </motion.svg>
      )}

      <div ref={column} className="pointer-events-none absolute top-0 h-full w-0" style={{ left: initialLeft }}>
        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && state !== "focused" && onSelect()}
          className="pointer-events-auto absolute left-3 whitespace-nowrap rounded-sm px-1 font-mono text-[11px] uppercase tracking-[0.14em] outline-offset-2"
          // Pushed lines sit close together: their labels run down the line instead.
          style={{ top: SPLIT_Y - 28, writingMode: state === "pushed" ? "vertical-rl" : undefined }}
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{
            opacity: state === "idle" ? 1 : state === "focused" ? 0 : mobile ? 0 : 0.55,
            y: 0,
          }}
          transition={{ ...fade, delay: reduce ? 0 : state === "idle" ? 0.05 : 0 }}
        >
          {(mobile || state === "pushed") && branch.short ? branch.short : branch.label}
        </motion.button>

        {!mobile && (
          <motion.div animate={{ opacity: state === "idle" ? 1 : 0 }} transition={fade}>
            {placed.map((e) => (
              <motion.div
                key={e.title}
                className="absolute left-5"
                style={{ top: e.y - 9, width: compactWidth }}
                initial={reduce ? false : { opacity: 0, x: -6 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "0px 0px -18% 0px" }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
              >
                <p className="font-mono text-[10px] text-muted">{when(e)}</p>
                <p className="line-clamp-2 text-[13px] font-medium leading-snug">{e.title}</p>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </>
  );
}

// One strand of a branch: its path, its entry dots and its pen tip, written straight to the DOM.
function useStrand(widthMV: MotionValue<number>, frac: MotionValue<number>, reveal: MotionValue<number>) {
  const path = useRef<SVGPathElement>(null);
  const dots = useRef<SVGGElement>(null);
  const pen = useRef<SVGCircleElement>(null);
  useBind([frac, widthMV], ([f, w]) => {
    const x = f * w;
    path.current?.setAttribute("d", branchPath(x, w / 2, layout.straightEnd, layout.bottomDot));
    dots.current?.setAttribute("transform", `translate(${x} 0)`);
    pen.current?.setAttribute("cx", String(x));
  });
  useBind([reveal], ([r]) => {
    pen.current?.setAttribute("cy", String(Math.min(Math.max(r, SPLIT_Y), layout.straightEnd)));
    pen.current?.setAttribute("opacity", r > SPLIT_Y && r < layout.straightEnd - 4 ? "1" : "0");
  });
  return { path, dots, pen };
}

type StrandProps = {
  frac: MotionValue<number>;
  widthMV: MotionValue<number>;
  reveal: MotionValue<number>;
  placed: Placed[];
  side: 1 | -1; // which way the entry ticks point
  focused: boolean;
  fade: { duration: number; ease: typeof EASE_OUT };
};

function Strand({ frac, widthMV, reveal, placed, side, focused, fade }: StrandProps) {
  const { path, dots, pen } = useStrand(widthMV, frac, reveal);
  return (
    <>
      <g mask="url(#reveal)">
        <motion.path
          ref={path}
          fill="none"
          stroke="currentColor"
          animate={{ strokeWidth: focused ? 1.75 : 1.25 }}
          transition={fade}
        />
        <g ref={dots}>
          {placed.map((e) => (
            <g key={e.title}>
              {e.endY !== undefined && (
                <rect x={-1.5} y={e.y} width={3} height={e.endY - e.y} rx={1.5} fill="currentColor" />
              )}
              <line x1={5 * side} x2={12 * side} y1={e.y} y2={e.y} stroke="currentColor" strokeWidth={1.25} />
              <motion.circle
                cx={0}
                cy={e.y}
                stroke="currentColor"
                strokeWidth={1.25}
                animate={{ r: focused ? 4.5 : 3.5, fill: focused ? "var(--ink)" : "var(--paper)" }}
                transition={fade}
              />
            </g>
          ))}
        </g>
      </g>
      <circle ref={pen} r={2.5} fill="currentColor" opacity={0} />
    </>
  );
}

type PanelProps = { branch: Branch; placed: Placed[]; left: number; right: number; reduce: boolean };

// The open branch: a dithered graphic and the full entries, between its two strands.
function FocusPanel({ branch, placed, left, right, reduce }: PanelProps) {
  const dur = (s: number) => (reduce ? 0 : s);
  const bandHeight = layout.straightEnd - SPLIT_Y;
  return (
    <motion.div
      className="absolute top-0 h-full"
      style={{ left: `calc(${left * 100}% + 28px)`, width: `calc(${(right - left) * 100}% - 56px)` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: dur(0.25), delay: dur(0.08), ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: { duration: dur(0.12) } }}
    >
      <div className="pointer-events-none absolute inset-x-0" style={{ top: SPLIT_Y, height: bandHeight }}>
        <div
          className="sticky top-0 h-screen text-ink opacity-25"
          style={{
            maskImage:
              "linear-gradient(to right, transparent, black 60%, black 85%, transparent), linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
            maskComposite: "intersect",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 60%, black 85%, transparent), linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)",
            WebkitMaskComposite: "source-in",
          }}
        >
          <Dither scene={branch.scene} reduceMotion={reduce} />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: SPLIT_Y - 44, height: bandHeight + 44 - ENTRY_GAP }}>
        <motion.div
          className="pointer-events-auto sticky top-0 max-w-md bg-paper/90 pb-3 pr-4 pt-4 backdrop-blur-sm"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: dur(0.3), delay: dur(0.1), ease: EASE_OUT }}
        >
          <h2 className="text-2xl font-semibold tracking-tight">{branch.title}</h2>
          <p className="mt-1 text-sm text-muted">{branch.summary}</p>
          {branch.stats && (
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em]">{branch.stats.join("  ·  ")}</p>
          )}
        </motion.div>
      </div>

      {placed.map((e, i) => (
        <motion.article
          key={e.title}
          className="absolute left-0 max-w-[46ch] pr-2"
          style={{ top: e.y - 10 }}
          initial={reduce ? false : { opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: dur(0.3), delay: dur(0.14 + i * 0.04), ease: EASE_OUT }}
        >
          <p className="font-mono text-[10px] text-muted">
            {when(e)}
            {e.org && <span>{`  ·  ${e.org}`}</span>}
          </p>
          <h3 className="text-[15px] font-medium leading-snug">
            {e.href ? (
              <a href={e.href} target="_blank" rel="noreferrer" className="underline decoration-1 underline-offset-4 hover:decoration-2">
                {e.title} ↗
              </a>
            ) : (
              e.title
            )}
          </h3>
          {e.detail && <p className="mt-1 text-[13px] leading-relaxed text-muted">{e.detail}</p>}
        </motion.article>
      ))}
    </motion.div>
  );
}
