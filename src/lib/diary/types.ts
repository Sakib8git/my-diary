import type { JSONContent } from "@tiptap/react";

export type InkTool = "pen" | "pencil" | "marker" | "eraser";

export interface Stroke {
  id: string;
  tool: InkTool;
  color: string;
  size: number;
  /** Flat [x, y, pressure, x, y, pressure, …] in page units. */
  pts: number[];
}

export interface TextElement {
  id: string;
  type: "text";
  x: number;
  y: number;
  w: number;
  doc: JSONContent;
  font: FontId;
  size: number;
  color: string;
  /** Line height as a multiple of the paper's ruling. */
  spacing: number;
  /** The first paragraph is the rest of a sentence begun on the previous page. */
  contd?: boolean;
  /** Text was poured into this block while it was off screen, so its height still needs checking. */
  needsFlow?: boolean;
}

export interface ImageElement {
  id: string;
  type: "image";
  x: number;
  y: number;
  w: number;
  h: number;
  path: string;
  tilt: number;
}

export type PageElement = TextElement | ImageElement;

export interface PageContent {
  elements: PageElement[];
  strokes: Stroke[];
}

/** The light half of an entry: enough for the contents list, calendar and search. */
export interface EntryMeta {
  id: string;
  userId: string;
  title: string;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Position among entries that share a date. */
  order: number;
  /** Plain text of the page, for search. */
  text: string;
  /** Set when this page carries on from another one. */
  continues: string | null;
  createdAt: number;
  updatedAt: number;
  /** Changes on every save. Lets us tell our own writes from another device's. */
  rev: string;
}

export type FontId =
  | "caveat"
  | "dancing"
  | "kalam"
  | "patrick"
  | "indie"
  | "shadows"
  | "homemade";

export type PaperStyle = "plain" | "lined" | "dotted" | "vintage";
export type PaperTone = "cream" | "ivory" | "white" | "sand" | "blush";
export type CoverColor = "brown" | "burgundy" | "forest" | "navy" | "black";
export type RibbonColor = "burgundy" | "red" | "green" | "navy";

export interface PenStyle {
  font: FontId;
  size: number;
  color: string;
  spacing: number;
}

export interface Preferences {
  title: string;
  cover: CoverColor;
  ribbon: RibbonColor;
  paper: PaperStyle;
  tone: PaperTone;
  bookmark: string | null;
  lastEntry: string | null;
  view: "auto" | "single";
  pen: PenStyle;
  /** False until the owner has named the diary. */
  personalised: boolean;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
}
