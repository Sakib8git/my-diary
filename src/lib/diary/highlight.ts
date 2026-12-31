/**
 * Marker ink: an uneven translucent band with darker edges where ink pools, drawn as an
 * inline SVG so it stretches along each line of text.
 */
export function highlightStyle(color: string, thickness: number) {
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color : "#ffe14a";
  const t = Math.min(100, Math.max(20, Number(thickness) || 62));
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 20' preserveAspectRatio='none'>` +
    `<g fill='${c}'>` +
    `<path fill-opacity='.5' d='M1 2.2C22 .6 46 1.9 74 1.1S131 .3 158 1.4 188 .5 199 1.9L198 10 199.4 18.1C176 19.6 150 18.3 121 19.2S66 18.4 39 19.4 12 18.6.6 18.9L1.6 11Z'/>` +
    `<path fill-opacity='.2' d='M1 2.2C22 .6 46 1.9 74 1.1S131 .3 158 1.4 188 .5 199 1.9L199 4.4C150 3 90 4.6 1.4 4.6Z'/>` +
    `<path fill-opacity='.22' d='M1.2 15.6C60 16.8 130 15 199 16L199.4 18.1C176 19.6 150 18.3 121 19.2S66 18.4 39 19.4 12 18.6.6 18.9Z'/>` +
    `<path fill-opacity='.18' d='M.6 2.2H3.4L4 18.8H.6ZM196 1.6h3.2l.2 16.6H196.6Z'/>` +
    `</g></svg>`;
  return {
    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg).replaceAll("'", "%27")}")`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `100% ${t}%`,
    backgroundPosition: "0 68%",
  };
}

export const highlightCss = (color: string, thickness: number) => {
  const s = highlightStyle(color, thickness);
  return `background-image:${s.backgroundImage};background-repeat:${s.backgroundRepeat};background-size:${s.backgroundSize};background-position:${s.backgroundPosition}`;
};
