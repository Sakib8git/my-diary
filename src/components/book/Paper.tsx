import { memo } from "react";
import { BODY_BOTTOM, BODY_TOP, PAGE_H, PAGE_W, RULE, TONES } from "@/lib/diary/constants";
import type { PaperStyle, PaperTone } from "@/lib/diary/types";

export type Side = "left" | "right";

// Vector lines stay even at every scale; a repeating gradient drops some of them.
let ruling = "";
for (let y = BODY_TOP + RULE; y <= BODY_BOTTOM; y += RULE) ruling += `M0 ${y - 0.5}H${PAGE_W}`;

export const Paper = memo(function Paper({
  style,
  tone,
  side,
}: {
  style: PaperStyle;
  tone: PaperTone;
  side: Side;
}) {
  return (
    <div className="absolute inset-0" aria-hidden>
      <div className="paper-base" style={{ backgroundColor: TONES[tone].value }} />
      {style === "lined" && (
        <svg className="paper-lined" viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}>
          <path d={ruling} />
        </svg>
      )}
      {(style === "dotted" || style === "vintage") && <div className={`paper-${style}`} />}
      <div className={`paper-gutter ${side}`} />
    </div>
  );
});
