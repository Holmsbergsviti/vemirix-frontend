import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
    // Real API calls are never made: every test stubs fetch.
    env: { NEXT_PUBLIC_DEMO_MODE: "false", NEXT_PUBLIC_API_BASE_URL: "https://api.test" },
  },
});
