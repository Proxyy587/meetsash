import { apps as allApps } from "@/content/apps";
import { guides as allGuides } from "@/content/guides";
import { releases as allReleases } from "@/content/changelog";
import type { App, Guide, Release } from "@/content/types";

export const apps: App[] = allApps;
export const guides: Guide[] = allGuides;
export const releases: Release[] = allReleases;

export const ours = apps.find(a => a.ours)!;
export const guidePath = (g: Pick<Guide, "slug">) => `/guides/${g.slug}`;
