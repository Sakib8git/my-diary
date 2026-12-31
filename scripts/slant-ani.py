"""Slants the Ani font so Bangla leans like the Latin handwriting beside it, and packs it as WOFF2.

Usage: python scripts/slant-ani.py Ani.ttf src/fonts/ani-slanted.woff2
Needs: pip install fonttools brotli
Source: https://freebangfont.nongnu.org (GPL v2 or later with font exception, (c) Dr Anirban Mitra)
"""
import sys
from fontTools.ttLib import TTFont

SLANT = 0.2
font = TTFont(sys.argv[1])

glyf = font["glyf"]
for name in font.getGlyphOrder():
    glyph = glyf[name]
    if glyph.isComposite():
        for part in glyph.components:
            part.x = round(part.x + part.y * SLANT)
    elif glyph.numberOfContours > 0:
        glyph.coordinates.transform(((1, 0), (SLANT, 1)))
        glyph.coordinates.toInt()
        glyph.removeHinting()
for name in font.getGlyphOrder():
    glyf[name].recalcBounds(glyf)


def anchors(value, seen):
    """Marks are placed by anchor points, which have to lean along with the outlines."""
    if id(value) in seen:
        return
    seen.add(id(value))
    if hasattr(value, "XCoordinate") and hasattr(value, "YCoordinate"):
        value.XCoordinate = round(value.XCoordinate + value.YCoordinate * SLANT)
    elif isinstance(value, list):
        for v in value:
            anchors(v, seen)
    elif hasattr(value, "__dict__"):
        for v in vars(value).values():
            anchors(v, seen)


if "GPOS" in font:
    font["GPOS"].ensureDecompiled(recurse=True)
    anchors(font["GPOS"].table, set())

for record in font["name"].names:
    if record.nameID in (1, 4, 16):
        record.string = "Ani Slanted"
    elif record.nameID == 6:
        record.string = "AniSlanted"
    elif record.nameID == 5:
        record.string = str(record.toUnicode()) + "; slanted for Personal Diary, 2026"
for tag in ("FFTM", "gasp"):
    if tag in font:
        del font[tag]
font.flavor = "woff2"
font.save(sys.argv[2])
