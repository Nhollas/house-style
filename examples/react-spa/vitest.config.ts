import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { msw } from "msw/vite";
import { defineConfig } from "vitest/config";

// One config, one project per environment. The file extension picks the project:
// *.test.ts runs in Node, *.test.tsx runs in a real browser.
export default defineConfig({
  test: {
    silent: "passed-only",
    clearMocks: true,
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
      {
        extends: true,
        // worker-only serves mockServiceWorker.js from the installed msw; the
        // browser project can't load the worker without it.
        plugins: [react(), msw({ mode: "worker-only" })],
        test: {
          name: "browser",
          include: ["src/**/*.test.tsx", "tests/**/*.test.tsx"],
          setupFiles: ["tests/setup/browser.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
