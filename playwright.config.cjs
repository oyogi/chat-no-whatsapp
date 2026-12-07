const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.cjs",
  fullyParallel: true,
  workers: 2,
  timeout: 20000,
  expect: { timeout: 6000 },
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    headless: true,
    viewport: { width: 1366, height: 900 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  projects: [
    {name: "chromium", use: {
      browserName: "chromium",
      launchOptions: process.env.CHATVEIL_CHROMIUM_PATH ? {executablePath: process.env.CHATVEIL_CHROMIUM_PATH, args: ["--no-sandbox"]} : {}
    }},
    {name: "firefox", use: {
      browserName: "firefox",
      launchOptions: process.env.CHATVEIL_FIREFOX_PATH ? {executablePath: process.env.CHATVEIL_FIREFOX_PATH} : {}
    }}
  ]
});
