import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  // Each deploy's scripts get their own addresses (?dpl=<commit>), so GitHub Pages' CDN can never hand out a copy
  // saved during an earlier deploy, such as a "not found" cached in the seconds between two deploys.
  deploymentId: process.env.GITHUB_SHA?.slice(0, 12) || undefined,
  basePath: isGitHubPages ? "/kinetixUI" : "",
  assetPrefix: isGitHubPages ? "/kinetixUI/" : undefined,
};

export default nextConfig;
