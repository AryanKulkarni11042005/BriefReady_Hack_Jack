import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keeps the dev badge off the "Built by Hack_Jack" link.
  devIndicators: { position: "bottom-right" },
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
