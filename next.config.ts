import type { NextConfig } from "next";

// The free website is static files: see lib/mode.ts.
const web = process.env.NEXT_PUBLIC_WEB === "1";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image. `npm start` needs the normal output.
  output: web ? "export" : process.env.DOCKER_BUILD ? "standalone" : undefined,
  // Leaving ".ts" out drops the server's files (API routes and proxy.ts) from the website.
  pageExtensions: web ? ["tsx"] : ["tsx", "ts"],
  images: { unoptimized: web },
  experimental: {
    agentFeedback: true,
  },
  // Neither works with a static export.
  cacheComponents: !web,
  partialPrefetching: !web,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
