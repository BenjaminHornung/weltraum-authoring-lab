import { expect, test } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  openTopology,
  trackBrowserFailures,
  trackExternalRequests,
} from "./support.js";

const evidenceDir = resolve(process.cwd(), "evidence/g03b");
const captureContract = [
  {
    id: "connected-ready",
    filename: "01-connected-ready.png",
    state: "ready",
    setup: async (page) => {
      await page.getByTestId("bridge-connect").click();
      await page.getByTestId("bridge-deliver-valid").click();
    },
  },
  {
    id: "stale-revision-rejected",
    filename: "02-stale-revision-rejected.png",
    state: "stale",
    setup: async (page) => {
      await page.getByTestId("bridge-connect").click();
      await page.getByTestId("bridge-deliver-valid").click();
      await page.getByTestId("bridge-deliver-duplicate").click();
    },
  },
  {
    id: "disconnected-frozen-preview",
    filename: "03-disconnected-frozen-preview.png",
    state: "disconnected",
    setup: async (page) => {
      await page.getByTestId("bridge-connect").click();
      await page.getByTestId("bridge-deliver-valid").click();
      await page.getByTestId("bridge-disconnect").click();
    },
  },
  {
    id: "runtime-restart-new-epoch",
    filename: "04-runtime-restart-new-epoch.png",
    state: "invalid",
    setup: async (page) => {
      await page.getByTestId("bridge-connect").click();
      await page.getByTestId("bridge-deliver-valid").click();
      await page.getByTestId("bridge-restart-runtime").click();
    },
  },
];

test("capture the four G03B Preview Bridge states", async ({ browser }) => {
  mkdirSync(evidenceDir, { recursive: true });
  const browserErrors = {};
  const externalRequests = {};

  for (const capture of captureContract) {
    const context = await browser.newContext({
      baseURL: "http://127.0.0.1:4173",
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      colorScheme: "dark",
      locale: "en-US",
    });
    const page = await context.newPage();
    const failures = trackBrowserFailures(page);
    const nonLocalRequests = trackExternalRequests(page);
    await openTopology(page, "hybrid");
    await capture.setup(page);
    await expect(page.getByTestId("bridge-connection-state")).toHaveText(capture.state);
    await expect(page.locator("[data-runtime-preview-projection]")).toBeVisible();
    await page.waitForTimeout(3_000);
    await page.waitForTimeout(600);
    await page.screenshot({ path: resolve(evidenceDir, capture.filename), fullPage: false });
    browserErrors[capture.id] = [...failures];
    externalRequests[capture.id] = [...nonLocalRequests];
    expect(failures).toEqual([]);
    expect(nonLocalRequests).toEqual([]);
    await context.close();
  }

  writeFileSync(
    resolve(evidenceDir, "browser-errors.json"),
    `${JSON.stringify(browserErrors, null, 2)}\n`,
    "utf8",
  );
  writeFileSync(
    resolve(evidenceDir, "external-requests.json"),
    `${JSON.stringify(externalRequests, null, 2)}\n`,
    "utf8",
  );
  writeFileSync(
    resolve(evidenceDir, "capture-environment.json"),
    `${JSON.stringify(
      {
        browserEngine: "chromium",
        browserVersion: browser.version(),
        viewport: { width: 1920, height: 1080 },
        deviceScaleFactor: 1,
        colorScheme: "dark",
        locale: "en-US",
        warmupMs: 3000,
        settleMs: 600,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
});
