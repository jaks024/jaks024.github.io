import { useEffect } from "react";
import type { MotionValue } from "motion/react";

// Runs `apply` with the latest values whenever one of the motion values changes.
// Use it to write SVG attributes directly: Motion 15 wrote motion values given as
// SVG attributes (height, cy, d) only on React renders here, not on every change.
export function useBind(sources: MotionValue<number>[], apply: (values: number[]) => void) {
  useEffect(() => {
    const run = () => apply(sources.map((s) => s.get()));
    const offs = sources.map((s) => s.on("change", run));
    run();
    return () => offs.forEach((off) => off());
  });
}
