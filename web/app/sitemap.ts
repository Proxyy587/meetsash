import type { MetadataRoute } from "next";
import { guidePath, guides } from "@/lib/content";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return [...["/", "/compare", "/guides", "/shortcuts", "/guide", "/changelog", "/benchmarks"].map(p => ({ url: SITE + p })), ...guides.map(g => ({ url: SITE + guidePath(g), lastModified: g.updated }))];
}
