import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  basePath: "/meetsash",
  assetPrefix: "/meetsash",
  trailingSlash: false,
  images: { unoptimized: true },
  devIndicators: false,
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },
};

export default config;
