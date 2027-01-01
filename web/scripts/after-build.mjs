// GitHub Pages serves /guides from guides.html, but /guides/ needs an index file in the folder.
import { copyFile } from "node:fs/promises";
if (!process.env.VERCEL) await copyFile(new URL("../out/guides.html", import.meta.url), new URL("../out/guides/index.html", import.meta.url));
