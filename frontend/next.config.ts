import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  poweredByHeader: false,
  // Dev only: let the app be opened through an HTTPS tunnel (Meta login and webhooks need one).
  allowedDevOrigins: ["*.trycloudflare.com", "*.ngrok-free.app"],
  cacheComponents: true,
  partialPrefetching: true,
  // Stops `next dev` from rewriting AGENTS.md with upgrade reminders on every start.
  experimental: { agentUpgrade: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin()(nextConfig);
