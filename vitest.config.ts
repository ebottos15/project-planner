import path from "path";
import { fileURLToPath } from "url";
import { config } from "dotenv";
import { defineConfig } from "vitest/config";

// vitest does NOT auto-load .env.local — load it so process.env.DATABASE_URL
// is available to the data-layer integration tests.
config({ path: ".env.local" });

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integration tests share one DB; run files sequentially to avoid
    // cross-test interference and pool contention.
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 20000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "",
    },
  },
});
