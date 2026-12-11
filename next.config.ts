import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  basePath: isGitHubPages ? "/kinetixUI" : "",
  assetPrefix: isGitHubPages ? "/kinetixUI/" : undefined,
  webpack(config) {
    // `import src from "./File.tsx?raw"` gives the file's source text (used to build the copyable component).
    config.module.rules.push({ resourceQuery: /raw/, type: "asset/source" });
    return config;
  },
};

export default nextConfig;
