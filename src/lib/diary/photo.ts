import { newId } from "./util";
import type { ImageElement } from "./types";
import { PAGE_W } from "./constants";

/** Sharp at the largest size a photo is shown. */
const LONGEST = 1280;
/** Photos live in the database, where one record may hold 1 MiB. */
const MAX_BYTES = 700_000;

/** Shrinks a photo to a sensible size, which also strips location data from it. */
export async function preparePhoto(file: File): Promise<{ blob: Blob; ratio: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file isn’t a picture this browser can open.");
  }
  const ratio = bitmap.height / bitmap.width;
  const encode = async (longest: number, quality: number) => {
    const k = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * k));
    canvas.height = Math.max(1, Math.round(bitmap.height * k));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const as = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
    const webp = await as("image/webp");
    // Safari answers a request for WebP with a very large PNG.
    return webp?.type === "image/webp" ? webp : as("image/jpeg");
  };
  let blob = await encode(LONGEST, 0.82);
  for (let step = 1; blob && blob.size > MAX_BYTES && step <= 4; step++) {
    blob = await encode(LONGEST * 0.8 ** step, 0.76);
  }
  bitmap.close();
  if (!blob || blob.size > MAX_BYTES) throw new Error("That picture could not be prepared.");
  return { blob, ratio };
}

export function photoElement(path: string, ratio: number): ImageElement {
  const w = Math.min(280, 340 / ratio);
  return {
    id: newId(),
    type: "image",
    path,
    x: (PAGE_W - w) / 2,
    y: 380,
    w,
    h: w * ratio,
    tilt: Math.round((Math.random() * 4 - 2) * 10) / 10,
  };
}
