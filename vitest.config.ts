import "dotenv/config";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // "server-only" throws unconditionally outside Next's own build pipeline
    // (it has no way to know Vitest isn't a client bundle), so no-op it here.
    alias: { "server-only": "/test/empty-module.ts" },
  },
  plugins: [react()],
  test: {
    environment: "node",
    globals: true,
  },
});
