import {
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
const serif = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

export const fontVariables = [caveat, dancing, kalam, patrick, indie, shadows, homemade, serif]
  .map((f) => f.variable)
  .join(" ");
