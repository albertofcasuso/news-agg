import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "domain",
          include: ["packages/**/*.test.ts", "tests/cloudflare-deployment.test.ts"],
          environment: "node",
        },
      },
      "./apps/web/vitest.config.ts",
    ],
  },
});
