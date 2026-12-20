import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 12_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  workers: process.env.CI ? 1 : undefined,
  use: { baseURL: "http://127.0.0.1:3100" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    env: { PLAYWRIGHT_TEST: "1" },
    command: `node node_modules/next/dist/bin/next ${process.env.TEST_PRODUCTION ? "start" : "dev"} --hostname 127.0.0.1 --port 3100`,
    url: "http://127.0.0.1:3100",
    reuseExistingServer: !process.env.CI,
  },
});
