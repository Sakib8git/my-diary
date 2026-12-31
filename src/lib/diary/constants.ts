import type {
  CoverColor,
  FontId,
  PaperStyle,
  PaperTone,
  Preferences,
  RibbonColor,
} from "./types";

/**
 * Every page is laid out in the same fixed coordinate space and then scaled to fit the
 * screen, so text, ink and photos keep their places on every device.
 */
export const PAGE_W = 560;
export const PAGE_H = 800;
export const RULE = 32;
export const BODY_TOP = 112;
export const BODY_BOTTOM = BODY_TOP + RULE * 20;
export const MARGIN_X = 50;
export const BODY_W = PAGE_W - MARGIN_X * 2;

/** ascent/descent are in em and let us sit every font's baseline on the ruled line. */
export const FONTS: Record<
  FontId,
  { label: string; css: string; bangla: string; ascent: number; descent: number }
> = {
  caveat: { label: "Caveat", css: "var(--font-caveat)", bangla: "var(--font-bn-ani)", ascent: 0.96, descent: 0.3 },
  dancing: { label: "Dancing Script", css: "var(--font-dancing)", bangla: "var(--font-bn-ani)", ascent: 0.92, descent: 0.28 },
  kalam: { label: "Kalam", css: "var(--font-kalam)", bangla: "var(--font-bn-atma)", ascent: 1.06, descent: 0.53 },
  patrick: { label: "Patrick Hand", css: "var(--font-patrick)", bangla: "var(--font-bn-atma)", ascent: 1.04, descent: 0.31 },
  indie: { label: "Indie Flower", css: "var(--font-indie)", bangla: "var(--font-bn-atma)", ascent: 0.97, descent: 0.49 },
  shadows: { label: "Shadows Into Light", css: "var(--font-shadows)", bangla: "var(--font-bn-ani)", ascent: 1.17, descent: 0.43 },
  homemade: { label: "Homemade Apple", css: "var(--font-homemade)", bangla: "var(--font-bn-ani)", ascent: 1.3, descent: 0.85 },
};
export const FONT_IDS = Object.keys(FONTS) as FontId[];
export const fontCss = (id: FontId) => {
  const font = FONTS[id] ?? FONTS.caveat;
  return `${font.css}, ${font.bangla}, cursive`;
};

export const INKS = [
  { label: "Black", value: "#23201d" },
  { label: "Blue", value: "#1f3f8f" },
  { label: "Red", value: "#a8232b" },
  { label: "Green", value: "#23633f" },
];

export const HIGHLIGHTS = [
  { label: "Yellow", value: "#ffe14a" },
  { label: "Pink", value: "#ff8fc0" },
  { label: "Green", value: "#8fe37a" },
  { label: "Blue", value: "#7cc8ff" },
  { label: "Orange", value: "#ffb04d" },
];

export const THICKNESS = [
  { label: "Fine", value: 34 },
  { label: "Medium", value: 62 },
  { label: "Broad", value: 88 },
];

export const SPACINGS = [
  { label: "Snug", value: 0.75 },
  { label: "On the lines", value: 1 },
  { label: "Relaxed", value: 1.5 },
  { label: "Double", value: 2 },
];

export const COVERS: Record<CoverColor, { label: string; base: string; foil: string }> = {
  brown: { label: "Dark brown", base: "#55301f", foil: "#d9b679" },
  burgundy: { label: "Burgundy", base: "#5b1626", foil: "#e0b983" },
  forest: { label: "Forest green", base: "#1f3d2c", foil: "#d6be82" },
  navy: { label: "Navy", base: "#1b2a48", foil: "#d9c08a" },
  black: { label: "Black", base: "#25221f", foil: "#cdb27c" },
};

export const RIBBONS: Record<RibbonColor, { label: string; base: string; dark: string; light: string }> = {
  burgundy: { label: "Burgundy", base: "#7a1a30", dark: "#4a0d1b", light: "#a53a52" },
  red: { label: "Red", base: "#b0212a", dark: "#701017", light: "#d9525a" },
  green: { label: "Dark green", base: "#1f5237", dark: "#0f3020", light: "#417a5b" },
  navy: { label: "Navy blue", base: "#22386b", dark: "#111f40", light: "#48619b" },
};

export const PAPERS: Record<PaperStyle, string> = {
  lined: "Lined",
  plain: "Plain",
  dotted: "Dotted",
  vintage: "Vintage",
};

export const TONES: Record<PaperTone, { label: string; value: string }> = {
  cream: { label: "Cream", value: "#f8f0dd" },
  ivory: { label: "Ivory", value: "#fbf7ec" },
  white: { label: "White", value: "#fdfcf9" },
  sand: { label: "Sand", value: "#eee0c4" },
  blush: { label: "Blush", value: "#f7e9e1" },
};

export const DEFAULT_PREFS: Preferences = {
  title: "My Diary",
  cover: "brown",
  ribbon: "burgundy",
  paper: "lined",
  tone: "cream",
  bookmark: null,
  lastEntry: null,
  view: "auto",
  pen: { font: "caveat", size: 26, color: INKS[1].value, spacing: 1 },
  personalised: false,
};

/** Firestore refuses documents over 1 MiB; stop a little short of it. */
export const MAX_PAGE_BYTES = 900_000;
