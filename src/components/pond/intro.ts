// The opening: the pond is painted one layer at a time, like a watercolor. Each layer is
// [start, length] in seconds after the painting is ready; the rest start at a time.
export const INTRO = {
  water: [0, 1.2],
  land: [0.4, 1.2],
  rocks: [1.0, 0.8],
  plants: [1.3, 1.1],
  pads: [1.9, 0.7],
  life: [2.2, 0.7],
  objects: 2.4, // then one more every OBJECT_STEP
  tree: 2.9,
  text: 3.3,
} as const;
export const OBJECT_STEP = 0.12;

// How far a layer has come in, 0 to 1, `t` seconds after the painting is ready.
export const reveal = ([start, length]: readonly [number, number], t: number) => Math.min(1, Math.max(0, (t - start) / length));
