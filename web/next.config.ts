import type { NextConfig } from "next";

// GitHub Pages serves the site from a folder, Vercel from the root of its own address.
const { VERCEL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
const base = VERCEL ? "" : "/meetsash";
const origin = VERCEL ? `https://${VERCEL_PROJECT_PRODUCTION_URL ?? "localhost"}` : "https://proxyy587.github.io";

const config: NextConfig = {
  output: "export",
  basePath: base,
  assetPrefix: base,
  env: { NEXT_PUBLIC_BASE: base, NEXT_PUBLIC_ORIGIN: origin },
  trailingSlash: false,
  images: { unoptimized: true },
  devIndicators: false,
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
};

export default config;
