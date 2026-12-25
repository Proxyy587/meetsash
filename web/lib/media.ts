import { closeSync, existsSync, openSync, readSync } from "node:fs";
import { join } from "node:path";
import { asset } from "./site";

/** Media is looked up at build time, so a missing file becomes a plain tone and never a broken picture. */
export interface Media { src: string | null; width: number; height: number }
export interface Clip { video: string | null; poster: string | null; width: number; height: number }

const file = (name: string) => join(process.cwd(), "public", "media", name);

/** Width and height from a WebP header. */
function size(path: string): [number, number] | null {
  const b = Buffer.alloc(30), f = openSync(path, "r");
  try { readSync(f, b, 0, 30, 0); } finally { closeSync(f); }
  switch (b.toString("latin1", 12, 16)) {
    case "VP8X": return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    case "VP8L": { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
    case "VP8 ": return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    default: return null;
  }
}

export function picture(name: string, fallback: [number, number]): Media {
  const path = file(name), there = existsSync(path);
  const [width, height] = (there && size(path)) || fallback;
  return { src: there ? asset(`/media/${name}`) : null, width, height };
}

export function clip(name: string, fallback: [number, number] = [1600, 1000]): Clip {
  const poster = picture(`${name}.webp`, fallback);
  return { video: existsSync(file(`${name}.mp4`)) ? asset(`/media/${name}.mp4`) : null, poster: poster.src, width: poster.width, height: poster.height };
}
