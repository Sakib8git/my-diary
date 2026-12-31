import { newId } from "./util";
import type { ImageElement } from "./types";
import { PAGE_W } from "./constants";

const LONGEST = 1600;

/** Shrinks a photo to a sensible size, which also strips location data from it. */
export async function preparePhoto(file: File): Promise<{ blob: Blob; ratio: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file isn’t a picture this browser can open.");
  }
  const k = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * k));
  canvas.height = Math.max(1, Math.round(bitmap.height * k));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const ratio = bitmap.height / bitmap.width;
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.86));
  if (!blob) throw new Error("That picture could not be prepared.");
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
