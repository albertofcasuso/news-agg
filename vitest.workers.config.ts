import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      miniflare: {
        d1Databases: ["DB"],
        compatibilityDate: "2026-11-26",
        bindings: { TEST_MIGRATIONS: await readD1Migrations("./packages/database/migrations") },
      },
    })),
  ],
  test: { include: ["tests/**/*.integration.test.ts"] },
});
