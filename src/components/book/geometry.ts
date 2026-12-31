import { PAGE_W } from "@/lib/diary/constants";

export const STRIPS = 14;
/** Phones get fewer strips: at their size the bend looks the same and turns more smoothly. */
export const STRIPS_SMALL = 8;

/** How far the spine trails the free edge. Zero would turn the page like a stiff board. */
const LAG = 0.62;

export interface StripPose {
  x: number;
  z: number;
  /** 0 lies flat on the right, π lies flat on the left. */
  angle: number;
}

/**
 * A page is a ribbon of narrow strips. The free edge lifts first and the bend travels back
 * to the spine, so the sheet curls over instead of swinging like a door. Every strip's angle
 * stays within 0…π, which means the sheet can never dip below the pages under it.
 */
export function leafPose(progress: number, strips = STRIPS): StripPose[] {
  const width = PAGE_W / strips;
  const out: StripPose[] = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i < strips; i++) {
    const u = (i + 0.5) / strips;
    const local = Math.min(1, Math.max(0, progress * (1 + LAG) - LAG * (1 - u)));
    const angle = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * local));
    out.push({ x, z, angle });
    x += Math.cos(angle) * width;
    z += Math.sin(angle) * width;
  }
  return out;
}

/** Light falls from the upper left, slightly in front of the book. */
const LX = -0.35;
const LZ = 0.937;

export function shade(angle: number, face: "front" | "back") {
  const lit = LX * -Math.sin(angle) + LZ * Math.cos(angle);
  const diff = LZ - (face === "front" ? lit : -lit);
  return { dark: Math.min(0.42, Math.max(0, diff) * 0.3), light: Math.max(0, -diff) * 1.6 };
}
