import type { PondTheme } from "@/content";
import type { RGB } from "./paint";

// The pond's looks. Every theme paints the same scene (same shore, plants and pads) in
// its own colors, so switching between them reads as the light and season changing.
export type ThemeId = PondTheme;

export type Theme = {
  id: ThemeId;
  paper: RGB;
  land: RGB[];
  under: RGB[]; // weeds under the water near the shore
  rock: RGB[];
  rockHi: RGB;
  moss: RGB;
  reed: RGB[];
  cattail: RGB;
  leafy: RGB[];
  canopy: RGB[];
  canopyHi: RGB;
  shadow: RGB;
  rim: RGB; // the shallow water along the shore
  depths: [RGB, RGB, RGB]; // deeper and deeper water
  pads: RGB[];
  padHi: RGB;
  vein: RGB;
  lotus: [RGB, RGB, RGB]; // outer petals, inner petals, heart
  flowers: RGB[];
  moon?: RGB; // the color of a moon reflected on the water
  lantern?: boolean; // a lit lantern on the bank
  // The water shader: a tint on the fish, the color of light on the waves, how much the
  // gusts brighten the water, and cloud cover.
  fish: RGB;
  light: RGB;
  sheen: number;
  clouds: number;
};

const day: Theme = {
  id: "day",
  paper: [243, 238, 227],
  land: [
    [198, 178, 138],
    [176, 160, 118],
    [150, 162, 104],
    [128, 148, 92],
    [188, 170, 130],
  ],
  under: [
    [70, 112, 84],
    [88, 120, 96],
    [120, 118, 100],
    [60, 98, 90],
  ],
  rock: [
    [146, 140, 128],
    [128, 132, 130],
    [160, 150, 132],
    [118, 116, 112],
  ],
  rockHi: [238, 234, 224],
  moss: [110, 140, 80],
  reed: [
    [96, 128, 60],
    [120, 146, 70],
    [80, 110, 58],
    [140, 150, 80],
  ],
  cattail: [120, 80, 50],
  leafy: [
    [86, 132, 72],
    [104, 146, 78],
    [70, 116, 70],
  ],
  canopy: [
    [62, 98, 60],
    [80, 118, 66],
    [48, 82, 56],
    [96, 128, 70],
  ],
  canopyHi: [170, 196, 120],
  shadow: [24, 54, 58],
  rim: [150, 186, 170],
  depths: [
    [104, 156, 160],
    [70, 124, 142],
    [48, 96, 124],
  ],
  pads: [
    [96, 140, 78],
    [108, 150, 82],
    [84, 128, 74],
  ],
  padHi: [150, 180, 100],
  vein: [190, 210, 150],
  lotus: [
    [234, 160, 180],
    [248, 212, 222],
    [236, 196, 90],
  ],
  flowers: [
    [248, 244, 234],
    [240, 204, 92],
    [196, 160, 214],
    [236, 150, 140],
  ],
  fish: [255, 255, 255],
  light: [242, 255, 255],
  sheen: 1,
  clouds: 1,
};

const summer: Theme = {
  ...day,
  id: "summer",
  paper: [246, 240, 224],
  land: [
    [214, 186, 128],
    [198, 172, 112],
    [146, 178, 90],
    [120, 164, 78],
    [210, 182, 124],
  ],
  under: [
    [56, 122, 82],
    [78, 132, 92],
    [110, 122, 92],
    [46, 112, 92],
  ],
  reed: [
    [84, 142, 52],
    [108, 162, 60],
    [68, 126, 50],
    [130, 166, 68],
  ],
  leafy: [
    [68, 142, 60],
    [90, 160, 66],
    [56, 126, 58],
  ],
  canopy: [
    [42, 106, 50],
    [62, 130, 58],
    [34, 90, 46],
    [80, 144, 62],
  ],
  canopyHi: [178, 216, 110],
  rim: [138, 198, 178],
  depths: [
    [86, 172, 170],
    [48, 140, 154],
    [30, 104, 136],
  ],
  pads: [
    [78, 150, 70],
    [94, 162, 76],
    [68, 138, 66],
  ],
  padHi: [162, 204, 100],
  vein: [198, 228, 150],
  lotus: [
    [242, 128, 160],
    [252, 198, 214],
    [246, 202, 78],
  ],
  flowers: [
    [252, 242, 222],
    [250, 200, 58],
    [232, 108, 120],
    [250, 150, 70],
  ],
  fish: [255, 250, 238],
  light: [255, 246, 214],
  clouds: 0.55,
};

const fall: Theme = {
  ...day,
  id: "fall",
  paper: [241, 233, 218],
  land: [
    [198, 160, 106],
    [178, 140, 90],
    [170, 140, 80],
    [150, 126, 74],
    [192, 154, 102],
  ],
  under: [
    [100, 96, 64],
    [112, 100, 70],
    [120, 110, 90],
    [80, 84, 70],
  ],
  moss: [150, 130, 70],
  reed: [
    [162, 130, 60],
    [178, 146, 72],
    [142, 110, 56],
    [186, 150, 80],
  ],
  cattail: [110, 70, 44],
  leafy: [
    [198, 110, 48],
    [212, 140, 60],
    [172, 84, 46],
  ],
  canopy: [
    [202, 96, 40],
    [216, 132, 48],
    [178, 64, 40],
    [226, 164, 70],
  ],
  canopyHi: [242, 196, 110],
  shadow: [40, 46, 52],
  rim: [162, 176, 164],
  depths: [
    [122, 148, 150],
    [88, 116, 132],
    [62, 90, 114],
  ],
  pads: [
    [136, 140, 72],
    [152, 146, 78],
    [122, 124, 66],
  ],
  padHi: [198, 176, 100],
  vein: [216, 200, 150],
  lotus: [
    [222, 150, 150],
    [242, 212, 200],
    [228, 180, 90],
  ],
  flowers: [
    [238, 170, 70],
    [202, 90, 60],
    [242, 228, 200],
    [216, 130, 60],
  ],
  fish: [255, 250, 240],
  light: [255, 242, 220],
  clouds: 1.2,
};

const night: Theme = {
  ...day,
  id: "night",
  paper: [22, 30, 36],
  land: [
    [40, 54, 48],
    [32, 46, 42],
    [36, 58, 48],
    [30, 50, 42],
    [46, 56, 50],
  ],
  under: [
    [20, 46, 48],
    [26, 50, 52],
    [34, 44, 48],
    [18, 40, 46],
  ],
  rock: [
    [70, 78, 84],
    [62, 70, 76],
    [78, 84, 88],
    [56, 62, 68],
  ],
  rockHi: [140, 150, 160],
  moss: [50, 70, 50],
  reed: [
    [52, 84, 58],
    [64, 96, 62],
    [44, 74, 52],
    [72, 100, 68],
  ],
  cattail: [64, 46, 36],
  leafy: [
    [42, 80, 58],
    [50, 92, 62],
    [36, 70, 52],
  ],
  canopy: [
    [24, 52, 42],
    [32, 64, 48],
    [20, 42, 36],
    [40, 72, 52],
  ],
  canopyHi: [72, 108, 86],
  shadow: [4, 10, 18],
  rim: [32, 60, 76],
  depths: [
    [22, 52, 78],
    [16, 38, 64],
    [10, 26, 50],
  ],
  pads: [
    [40, 78, 58],
    [46, 86, 62],
    [36, 70, 54],
  ],
  padHi: [72, 114, 82],
  vein: [104, 144, 112],
  lotus: [
    [212, 170, 192],
    [232, 212, 222],
    [224, 204, 140],
  ],
  flowers: [
    [150, 156, 160],
    [150, 140, 100],
    [110, 104, 140],
    [140, 110, 120],
  ],
  moon: [240, 234, 200],
  lantern: true,
  fish: [150, 166, 200],
  light: [220, 230, 255],
  sheen: 0.3,
  clouds: 0,
};

// Winter: snow on the banks and the tree, ice along the shore, ice floes where the lily
// pads were, and cold, dark water. The frogs are asleep and snow falls.
const winter: Theme = {
  ...day,
  id: "winter",
  paper: [240, 242, 243],
  land: [
    [236, 238, 240],
    [224, 229, 234],
    [212, 219, 226],
    [244, 244, 244],
    [200, 202, 200],
  ],
  under: [
    [96, 112, 120],
    [110, 120, 124],
    [124, 128, 128],
    [88, 104, 112],
  ],
  rock: [
    [132, 136, 142],
    [118, 124, 130],
    [146, 148, 152],
    [108, 112, 118],
  ],
  rockHi: [252, 252, 252],
  moss: [176, 182, 178],
  reed: [
    [168, 150, 112],
    [150, 134, 100],
    [182, 166, 128],
    [136, 122, 94],
  ],
  cattail: [96, 74, 56],
  leafy: [
    [118, 138, 128],
    [206, 214, 218],
    [96, 116, 108],
  ],
  canopy: [
    [150, 142, 134],
    [216, 222, 228],
    [124, 116, 110],
    [238, 240, 242],
  ],
  canopyHi: [255, 255, 255],
  shadow: [40, 56, 74],
  rim: [214, 228, 234],
  depths: [
    [120, 150, 166],
    [86, 118, 140],
    [60, 88, 114],
  ],
  pads: [
    [222, 232, 238],
    [208, 222, 230],
    [232, 238, 242],
  ],
  padHi: [250, 252, 252],
  vein: [190, 206, 216],
  lotus: [
    [242, 245, 248],
    [252, 252, 252],
    [218, 226, 232],
  ],
  flowers: [
    [238, 240, 242],
    [222, 228, 234],
    [204, 210, 218],
    [236, 236, 236],
  ],
  fish: [220, 228, 240],
  light: [236, 244, 255],
  sheen: 0.6,
  clouds: 1.3,
};

export const THEMES: Record<ThemeId, Theme> = { day, summer, fall, night, winter };
