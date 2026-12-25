// Smaller copies of the window captures for the comparison pictures. Made before each build, so a new capture needs no extra step.
import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const media = new URL("../public/media/", import.meta.url), at = path => fileURLToPath(new URL(path, media));
await mkdir(at("small/"), { recursive: true });
for (const name of ["win-safari", "win-textedit", "win-terminal", "win-preview"]) {
  if (!existsSync(at(`${name}.webp`))) continue;
  for (const height of [400, 860]) await sharp(at(`${name}.webp`)).resize({ height }).webp({ quality: 84 }).toFile(at(`small/${name}-${height}.webp`));
}
