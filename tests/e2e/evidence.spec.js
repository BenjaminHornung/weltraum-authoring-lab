import { expect, test } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { openTopology, trackBrowserFailures } from "./support.js";

const evidenceDir = resolve(process.cwd(), "evidence/g03a");
const topologyCaptures = [
  ["developer", "01-separate-developer-app.png"],
  ["embedded", "02-embedded-runtime-workspace.png"],
  ["hybrid", "03-hybrid-shell-preview.png"],
];

test("capture the three topology contracts and side-by-side comparison", async ({ page, browser }) => {
  mkdirSync(evidenceDir, { recursive: true });
  const errorLists = {};

  for (const [topology, filename] of topologyCaptures) {
    const failures = trackBrowserFailures(page);
    await openTopology(page, topology);
    await page.waitForTimeout(3_000);
    await page.waitForTimeout(600);
    await expect(page.locator("[data-viewport-canvas]")).toBeVisible();
    await page.screenshot({ path: resolve(evidenceDir, filename), fullPage: false });
    errorLists[topology] = [...failures];
    expect(failures).toEqual([]);
  }

  const cards = topologyCaptures
    .map(([topology, filename], index) => {
      const image = readFileSync(resolve(evidenceDir, filename)).toString("base64");
      const title = ["Separate Developer App", "Embedded Runtime Workspace", "Hybrid Shell + Preview"][index];
      return `
        <article>
          <header><span>0${index + 1}</span><strong>${title}</strong><small>${topology}</small></header>
          <img src="data:image/png;base64,${image}" alt="${title}" />
        </article>
      `;
    })
    .join("");

  await page.setContent(`
    <!doctype html>
    <html>
      <head>
        <style>
          * { box-sizing: border-box; }
          html, body { width: 1920px; height: 1080px; margin: 0; overflow: hidden; background: #071014; color: #d6e0e2; font-family: Arial, sans-serif; }
          body { padding: 44px 36px 34px; }
          h1 { margin: 0; font: 36px Georgia, serif; font-weight: 500; }
          p { margin: 8px 0 27px; color: #748990; font-size: 14px; letter-spacing: .08em; text-transform: uppercase; }
          main { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
          article { overflow: hidden; border: 1px solid #38505a; background: #0f1a1f; }
          header { height: 68px; display: grid; grid-template-columns: 46px 1fr; grid-template-rows: 1fr 1fr; align-items: end; padding: 10px 12px; border-bottom: 2px solid #bd8848; }
          header span { grid-row: 1 / 3; color: #e2a85c; font: italic 27px Georgia, serif; }
          header strong { font-size: 14px; }
          header small { align-self: start; color: #667a81; font-size: 10px; text-transform: uppercase; }
          img { width: 100%; height: 780px; display: block; object-fit: cover; object-position: center top; }
          footer { margin-top: 19px; display: flex; justify-content: space-between; color: #6f838a; font-size: 11px; letter-spacing: .08em; }
          footer strong { color: #e0b77a; }
        </style>
      </head>
      <body>
        <h1>G03A · Editor Topology Comparison</h1>
        <p>Same fixture · same mock contracts · different integration boundaries</p>
        <main>${cards}</main>
        <footer><span>ISOLATED PROTOTYPE · NO PRODUCT AUTHORITY · MOCK DATA</span><strong>HUMAN VISUAL REVIEW REQUIRED</strong></footer>
      </body>
    </html>
  `);
  await page.screenshot({ path: resolve(evidenceDir, "04-side-by-side-comparison.png"), fullPage: false });

  writeFileSync(
    resolve(evidenceDir, "browser-errors.json"),
    `${JSON.stringify(errorLists, null, 2)}\n`,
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
        warmupMs: 3000,
        settleMs: 600,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
});
