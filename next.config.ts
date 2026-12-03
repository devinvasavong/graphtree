import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server for the Docker image. `npm start` needs the normal output.
  output: process.env.DOCKER_BUILD ? "standalone" : undefined,
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
