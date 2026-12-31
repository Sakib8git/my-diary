import localFont from "next/font/local";
import {
  Atma,
  Caveat,
  Cormorant_Garamond,
  Dancing_Script,
  Homemade_Apple,
  Indie_Flower,
  Kalam,
  Patrick_Hand,
  Shadows_Into_Light,
} from "next/font/google";

// `subsets` only picks what is preloaded; accented letters are still fetched when used.
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], variable: "--font-dancing" });
const kalam = Kalam({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-kalam", preload: false });
const patrick = Patrick_Hand({ subsets: ["latin"], weight: "400", variable: "--font-patrick", preload: false });
const indie = Indie_Flower({ subsets: ["latin"], weight: "400", variable: "--font-indie", preload: false });
const shadows = Shadows_Into_Light({ subsets: ["latin"], weight: "400", variable: "--font-shadows", preload: false });
const homemade = Homemade_Apple({ subsets: ["latin"], weight: "400", variable: "--font-homemade", preload: false });
// Bangla handwriting. The unicode range means it is only fetched for Bangla text.
const bangla = localFont({
  src: "../fonts/ani-slanted.woff2",
  variable: "--font-bn-ani",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0964-0965, U+0980-09FF, U+200C-200D, U+25CC" }],
});
const banglaRound = Atma({ subsets: ["bengali"], weight: ["300", "600"], variable: "--font-bn-atma", preload: false });
const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

export const fontVariables = [caveat, dancing, kalam, patrick, indie, shadows, homemade, bangla, banglaRound, serif]
  .map((f) => f.variable)
  .join(" ");
