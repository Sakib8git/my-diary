// Bakes the material textures once, so the browser never runs costly SVG filters.
// Run with: npm run textures
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const out = (name) => fileURLToPath(new URL(`../public/textures/${name}`, import.meta.url));
const svg = (w, h, filter, extra = "") =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs>${filter}</defs>` +
      `<rect width="100%" height="100%" filter="url(#f)"/>${extra}</svg>`,
  );

// Leather: pebbled grain, lit from the top left. Neutral grey, blended over the cover colour.
await sharp(
  svg(
    1200,
    1600,
    `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="turbulence" baseFrequency="0.055 0.06" numOctaves="4" seed="11" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.6 0.6 0 0 0" result="h"/>
      <feDiffuseLighting in="h" surfaceScale="3.2" diffuseConstant="1.05" lighting-color="#fff">
        <feDistantLight azimuth="235" elevation="52"/>
      </feDiffuseLighting>
    </filter>`,
  ),
)
  .flatten({ background: "#808080" })
  .greyscale()
  .normalise({ lower: 1, upper: 99 })
  .linear(0.62, 52)
  .blur(0.6)
  .toBuffer()
  .then((b) => sharp(b).resize(620).webp({ quality: 40, effort: 6 }).toFile(out("leather.webp")));

// Paper: soft mottling plus fine fibres. Close to white, multiplied over the paper tone.
const mottle = await sharp(
  svg(
    1120,
    1600,
    `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.009" numOctaves="4" seed="4"/>
      <feColorMatrix type="matrix" values=".5 .5 0 0 0  .5 .5 0 0 0  .5 .5 0 0 0  0 0 0 0 1"/>
    </filter>`,
  ),
)
  .greyscale()
  .normalise()
  .toBuffer()
  // sharp runs normalise last within one pipeline, so the levels need a second pass.
  .then((b) => sharp(b).linear(0.05, 238).toBuffer());
const fibre = await sharp(
  svg(
    1120,
    1600,
    `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.32 0.42" numOctaves="4" seed="9" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 .6 0 0 0" result="h"/>
      <feDiffuseLighting in="h" surfaceScale="0.9" diffuseConstant="1.1" lighting-color="#fff">
        <feDistantLight azimuth="225" elevation="60"/>
      </feDiffuseLighting>
    </filter>`,
  ),
)
  .greyscale()
  .normalise({ lower: 1, upper: 99 })
  .toBuffer()
  .then((b) => sharp(b).linear(0.1, 230).toBuffer());
await sharp(mottle)
  .composite([{ input: fibre, blend: "multiply" }])
  .greyscale()
  .linear(1.08, 0)
  .toBuffer()
  .then((b) => sharp(b).resize(840).webp({ quality: 50, effort: 6 }).toFile(out("paper.webp")));

// Desk: long walnut grain, broken into planks.
const W = 2000;
const H = 1300;
const plankH = H / 4;
const planks = [];
for (let i = 0; i < 4; i++) {
  const grain = await sharp(
    svg(
      W,
      Math.ceil(plankH),
      `<filter id="f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.002 0.075" numOctaves="8" seed="${21 + i * 7}"/>
        <feColorMatrix type="matrix" values="0.5 0.5 0 0 0  0.5 0.5 0 0 0  0.5 0.5 0 0 0  0 0 0 0 1"/>
      </filter>`,
    ),
  )
    .greyscale()
    .normalise()
    .toBuffer();
  const lift = [0, 7, -5, 4][i];
  const toned = await sharp(grain)
    .toColourspace("srgb")
    .linear([0.3, 0.215, 0.15], [74 + lift, 47 + lift, 30 + lift])
    .toBuffer();
  planks.push({ input: toned, top: Math.round(i * plankH), left: 0 });
}
const seams = [1, 2, 3]
  .map((i) => {
    const y = Math.round(i * plankH);
    return `<rect x="0" y="${y - 2}" width="${W}" height="3" fill="#000" opacity=".5"/><rect x="0" y="${y + 1}" width="${W}" height="1" fill="#fff" opacity=".09"/>`;
  })
  .join("");
await sharp({ create: { width: W, height: H, channels: 3, background: "#4b301f" } })
  .composite([
    ...planks,
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${seams}</svg>`) },
  ])
  .webp({ quality: 72 })
  .toFile(out("desk.webp"));
console.log("Textures written to public/textures");
