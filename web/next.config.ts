import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

// GitHub Pages serves the site from a folder, Vercel from the root of its own address.
const { VERCEL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
const base = VERCEL ? "" : "/meetsash";
const origin = VERCEL ? `https://${VERCEL_PROJECT_PRODUCTION_URL ?? "localhost"}` : "https://proxyy587.github.io";

// Vercel takes feedback itself, once it has a webhook. Everywhere else it goes to the address that the app uses too, see docs/feedback.md.
const feedback = process.env.FEEDBACK_URL ?? (VERCEL ? (process.env.DISCORD_FEEDBACK_WEBHOOK ? "/api/feedback" : "") : readFileSync("FEEDBACK_ADDRESS", "utf8").trim());

// Visits are counted only where there is a database for them, see docs/stats.md.
const counts = VERCEL && process.env.STATS_PASSWORD && (process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL) ? "1" : "";

const config: NextConfig = {
  output: VERCEL ? undefined : "export",
  pageExtensions: VERCEL ? ["vercel.tsx", "vercel.ts", "tsx", "ts"] : ["tsx", "ts"],
  basePath: base,
  assetPrefix: base,
  env: { NEXT_PUBLIC_BASE: base, NEXT_PUBLIC_ORIGIN: origin, NEXT_PUBLIC_FEEDBACK: feedback, NEXT_PUBLIC_COUNTS: counts, NEXT_PUBLIC_ON_VERCEL: VERCEL ? "1" : "" },
  trailingSlash: false,
  images: { unoptimized: true },
  devIndicators: false,
};

export default config;
