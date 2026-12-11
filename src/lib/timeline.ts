import { NOW, START_YEAR, branches, type Branch, type Entry } from "@/content";

// Vertical layout of the tree, in px from the top of the tree.
export const NAME_DOT_Y = 360; // low enough that the name sits near the middle of the first screen
export const SPLIT_Y = NAME_DOT_Y + 220; // where the branches become straight
export const TIME_TOP = SPLIT_Y + 110; // y of January of START_YEAR
const YEAR_MIN = 160;
export const ENTRY_GAP = 128; // room for one expanded entry
const CONVERGE = 220;

// Horizontal positions, as fractions of the tree width.
// `edge` and `step` place the lines pushed aside; `half` is how far a split line opens.
const FRACTIONS = {
  desktop: { base: [0.2, 0.4, 0.6, 0.8], edge: 0.05, step: 0.035, half: 0.33 },
  mobile: { base: [0.18, 0.4, 0.62, 0.84], edge: 0.03, step: 0.025, half: 0.38 },
};

// Each branch is two strands. Apart from focus they lie on top of each other as one line.
// The focused branch splits open around the middle; the others move out to the side they
// were on, in order.
export function targetStrands(index: number, focus: number | null, mobile: boolean): [number, number] {
  const f = mobile ? FRACTIONS.mobile : FRACTIONS.desktop;
  if (focus === null) return [f.base[index], f.base[index]];
  if (index === focus) return [0.5 - f.half, 0.5 + f.half];
  const x =
    index < focus ? f.edge + index * f.step : 1 - f.edge - (branches.length - 1 - index) * f.step;
  return [x, x];
}

export function focusArea(mobile: boolean) {
  const f = mobile ? FRACTIONS.mobile : FRACTIONS.desktop;
  return { left: 0.5 - f.half, right: 0.5 + f.half };
}

const parse = (d: string) => {
  const [y, m] = (d === "present" ? NOW : d).split("-").map(Number);
  return { y, m };
};

export type Placed = Entry & { y: number; endY?: number };

export type Layout = {
  years: { year: number; y: number }[];
  branches: Placed[][];
  straightEnd: number;
  bottomDot: number;
  height: number;
};

export function buildLayout(branches: Branch[]): Layout {
  const lastYear = parse(NOW).y;
  const years: number[] = [];
  for (let y = START_YEAR; y <= lastYear; y++) years.push(y);

  // A busy year gets more height, so expanded entries do not overlap.
  const top = new Map<number, number>();
  const size = new Map<number, number>();
  let cursor = TIME_TOP;
  for (const year of years) {
    const busiest = Math.max(
      ...branches.map((b) => b.entries.filter((e) => parse(e.date).y === year).length),
    );
    const h = Math.max(YEAR_MIN, busiest * ENTRY_GAP + 40);
    top.set(year, cursor);
    size.set(year, h);
    cursor += h;
  }
  const yOf = (d: string) => {
    const { y, m } = parse(d);
    const year = Math.min(Math.max(y, START_YEAR), lastYear);
    return top.get(year)! + ((m - 1) / 12) * size.get(year)!;
  };

  let lowest = cursor;
  const placed = branches.map((b) => {
    let prev = -Infinity;
    return b.entries.map((e) => {
      const y = Math.max(yOf(e.date), prev + ENTRY_GAP);
      prev = y;
      lowest = Math.max(lowest, y + ENTRY_GAP);
      return { ...e, y, endY: e.end ? Math.max(y + 24, yOf(e.end)) : undefined };
    });
  });

  const straightEnd = lowest;
  const bottomDot = straightEnd + CONVERGE;
  return {
    years: years.map((year) => ({ year, y: top.get(year)! })),
    branches: placed,
    straightEnd,
    bottomDot,
    height: bottomDot,
  };
}

// One branch: out of the name dot, straight down through time, into the bottom dot.
export function branchPath(x: number, cx: number, straightEnd: number, bottomDot: number) {
  return [
    `M ${cx} ${NAME_DOT_Y}`,
    `C ${cx} ${NAME_DOT_Y + 70}, ${x} ${SPLIT_Y - 130}, ${x} ${SPLIT_Y}`,
    `L ${x} ${straightEnd}`,
    `C ${x} ${straightEnd + 130}, ${cx} ${bottomDot - 70}, ${cx} ${bottomDot}`,
  ].join(" ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (d: string) => {
  if (d === "present") return "present";
  const { y, m } = parse(d);
  return `${MONTHS[m - 1]} ${y}`;
};

export function when(e: Entry) {
  if (e.when) return e.when;
  return e.end ? `${label(e.date)} – ${label(e.end)}` : label(e.date);
}
