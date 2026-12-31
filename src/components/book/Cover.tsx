import { COVERS, PAGE_H, PAGE_W } from "@/lib/diary/constants";
import type { CoverColor } from "@/lib/diary/types";

/** How far the boards reach past the pages. */
export const BOARD = 13;
export const COVER_W = PAGE_W + BOARD;
export const COVER_H = PAGE_H + BOARD * 2;

export function CoverFace({ title, color, name }: { title: string; color: CoverColor; name?: string }) {
  const { base, foil } = COVERS[color];
  const size = title.length > 26 ? 38 : title.length > 14 ? 48 : 60;
  return (
    <div className="cover-face leather" style={{ backgroundColor: base, "--foil": foil } as React.CSSProperties}>
      <div className="cover-light" />
      <div className="cover-hinge" />
      <svg className="absolute inset-0" viewBox={`0 0 ${COVER_W} ${COVER_H}`} aria-hidden>
        <g fill="none">
          {/* Stitching: each stitch has a hole shadow beneath and a lit thread on top. */}
          <rect x="54" y="20" width={COVER_W - 74} height={COVER_H - 40} rx="13" stroke="#000" strokeOpacity=".5" strokeWidth="3.4" strokeDasharray="9 5.5" strokeLinecap="round" transform="translate(.6 1.3)" />
          <rect x="54" y="20" width={COVER_W - 74} height={COVER_H - 40} rx="13" stroke={foil} strokeOpacity=".78" strokeWidth="2.1" strokeDasharray="9 5.5" strokeLinecap="round" />
          {/* Embossed frame: a pressed line reads as dark above, light below. */}
          <rect x="88" y="54" width={COVER_W - 142} height={COVER_H - 108} rx="5" stroke="#000" strokeOpacity=".42" strokeWidth="2.6" />
          <rect x="88" y="55.8" width={COVER_W - 142} height={COVER_H - 108} rx="5" stroke="#fff" strokeOpacity=".14" strokeWidth="1.4" />
          <rect x="97" y="63" width={COVER_W - 160} height={COVER_H - 126} rx="3" stroke="#000" strokeOpacity=".3" strokeWidth="1.2" />
          <rect x="97" y="64.2" width={COVER_W - 160} height={COVER_H - 126} rx="3" stroke="#fff" strokeOpacity=".1" strokeWidth="1" />
        </g>
      </svg>
      <div className="cover-title">
        <span className="foil" style={{ fontSize: size }}>
          {title || "My Diary"}
        </span>
        <svg width="150" height="16" viewBox="0 0 150 16" className="foil-mark" aria-hidden>
          <path d="M4 8h54M92 8h54" stroke="currentColor" strokeWidth="1.3" />
          <path d="M75 1.500L81.5 8 75 14.5 68.5 8z" fill="currentColor" />
        </svg>
      </div>
      {name && <span className="foil cover-name">{name}</span>}
    </div>
  );
}
