import { expect } from "@playwright/test";

export function trackBrowserFailures(page) {
  const failures = [];
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(`console:${message.text()}`);
  });
  page.on("pageerror", (error) => failures.push(`pageerror:${error.message}`));
  page.on("requestfailed", (request) => {
    failures.push(`requestfailed:${request.method()}:${request.url()}:${request.failure()?.errorText}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      failures.push(`http:${response.status()}:${response.url()}`);
    }
  });
  return failures;
}

export function trackExternalRequests(page) {
  const requests = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (["http:", "https:"].includes(url.protocol) && url.origin !== "http://127.0.0.1:4173") {
      requests.push(`${request.method()}:${request.url()}`);
    }
  });
  return requests;
}

export async function openTopology(page, topology) {
  await page.goto(`/?topology=${topology}`, { waitUntil: "load" });
  await expect(page.locator("#app")).toHaveAttribute("data-app-ready", "true");
  await expect(page.locator("[data-topology]")).toHaveAttribute("data-topology", topology);
  await expect(page.getByText("ISOLATED PROTOTYPE", { exact: true })).toBeVisible();
  await expect(page.getByText("NO PRODUCT AUTHORITY", { exact: true })).toBeVisible();
  await expect(page.getByText("MOCK DATA", { exact: true })).toBeVisible();
}
