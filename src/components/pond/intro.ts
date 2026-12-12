// The opening. While the pond is painted, a small spinner turns in the middle. Then a drop
// falls there, and the pond is revealed by a ripple spreading out from where it lands.
export const DROP = 0.5; // seconds the drop takes to fall
export const SPREAD = 1.5; // seconds the ripple takes to reach past the farthest corner
export const TREE = DROP + SPREAD * 0.6; // when the tree shadow comes in
export const TEXT = DROP + SPREAD * 0.8; // and the text
// The ripple's easing, for CSS: the same ease-out as `rippleRadius`.
export const SPREAD_EASE = "cubic-bezier(0.33, 1, 0.68, 1)";

// How far the ripple has spread, in px, `t` seconds after the drop starts to fall.
export function rippleRadius(t: number, far: number) {
  const p = Math.min(1, Math.max(0, (t - DROP) / SPREAD));
  return far * (1 - (1 - p) ** 3);
}

// When the ripple reaches `d` px from the middle, in seconds after the drop starts to fall.
export function rippleReaches(d: number, far: number) {
  return DROP + SPREAD * (1 - Math.cbrt(1 - Math.min(1, d / far)));
}

// How far the ripple must spread to cover a w x h screen, with room for its soft edge.
export const rippleFar = (w: number, h: number) => Math.hypot(w, h) / 2 + 200;
