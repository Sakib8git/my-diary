"use client";

import { COVERS } from "@/lib/diary/constants";
import { useDiary } from "@/store/diary";

/** The inside of the front cover, with a bookplate. */
export function Endpaper() {
  const cover = useDiary((s) => s.prefs.cover);
  const title = useDiary((s) => s.prefs.title);
  const name = useDiary((s) => s.profile?.displayName);
  const local = useDiary((s) => s.backend?.kind === "local");
  return (
    <div className="page-face endpaper" style={{ backgroundColor: COVERS[cover].base }}>
      <div className="endpaper-pattern" />
      <div className="bookplate">
        <span className="bookplate-title">{title}</span>
        <span className="bookplate-rule" />
        {!local && name ? (
          <>
            <span className="bookplate-small">belongs to</span>
            <span className="bookplate-name">{name}</span>
          </>
        ) : (
          <span className="bookplate-small">a private diary</span>
        )}
      </div>
      <div className="paper-gutter left" />
    </div>
  );
}
