import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Deliberately not using Cache Components (the Next.js 16 default scaffold
  // enables it): it needs Suspense-gated session reads and `use cache: private`
  // for anything auth/DB-backed, which adds real complexity for a CRUD app
  // that's mainly a vehicle for this assessment's DevOps tasks. Standard
  // dynamic-by-default rendering is simpler to defend line by line.
  output: "standalone",
  poweredByHeader: false,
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
