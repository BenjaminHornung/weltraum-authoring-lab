import { expect, test } from "@playwright/test";
import {
  openTopology,
  trackBrowserFailures,
  trackExternalRequests,
} from "./support.js";

async function connectAndDeliverFirstPreview(page) {
  await page.getByTestId("bridge-connect").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("ready");
  await page.getByTestId("bridge-deliver-valid").click();
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
}

test("Hybrid negotiates ready and adopts a visible read-only Preview with keyboard controls", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");

  await expect(page.getByTestId("bridge-panel")).toBeVisible();
  await expect(page.getByTestId("bridge-contract-version")).toHaveText("1.0.0");
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("disconnected");
  await expect(page.getByTestId("bridge-runtime-epoch")).toHaveText("runtime-epoch-0001");
  await expect(page.getByTestId("bridge-source-binding")).toContainText("scene:hestia-outpost");
  await expect(page.getByTestId("bridge-source-revision")).toHaveText("r12");

  const connect = page.getByTestId("bridge-connect");
  await connect.focus();
  await expect(connect).toBeFocused();
  await connect.press("Enter");
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("ready");
  await expect(page.getByTestId("bridge-active-epoch")).toHaveText("runtime-epoch-0001");
  await expect(page.getByTestId("bridge-capabilities").locator(".is-available")).toHaveCount(3);

  const deliver = page.getByTestId("bridge-deliver-valid");
  await deliver.focus();
  await expect(deliver).toBeFocused();
  await deliver.press("Space");
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
  await expect(page.getByTestId("bridge-content-digest")).toHaveText(/^fnv1a32:[0-9a-f]{8}$/);
  await expect(page.locator("[data-runtime-preview-title]")).toHaveText("ACCEPTED RUNTIME PREVIEW p1");

  await expect(page.locator("[data-revision-footer]")).toHaveText("r12 / p0");
  await expect(page.getByTestId("inspector-position-x")).toHaveValue("-1.5");
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("duplicate revision is rejected as stale without replacing p1", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");
  await connectAndDeliverFirstPreview(page);
  const digest = await page.getByTestId("bridge-content-digest").textContent();

  await page.getByTestId("bridge-deliver-duplicate").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("stale");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText(
    "DUPLICATE_PREVIEW_REVISION:p1",
  );
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
  await expect(page.getByTestId("bridge-content-digest")).toHaveText(digest);
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("wrong SourceBinding is rejected and the accepted projection remains diagnostic-only", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");
  await connectAndDeliverFirstPreview(page);
  const digest = await page.getByTestId("bridge-content-digest").textContent();

  await page.getByTestId("bridge-deliver-wrong-source").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("invalid");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText("SOURCE_BINDING_MISMATCH");
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
  await expect(page.getByTestId("bridge-content-digest")).toHaveText(digest);
  await expect(page.locator("[data-revision-footer]")).toHaveText("r12 / p0");
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("Disconnect visibly freezes the last accepted Preview without reconnecting", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");
  await connectAndDeliverFirstPreview(page);

  await page.getByTestId("bridge-disconnect").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("disconnected");
  await expect(page.getByTestId("bridge-frozen-preview")).toHaveText("FROZEN / STALE");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText(
    "DISCONNECTED_PREVIEW_FROZEN",
  );
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
  await expect(page.locator("[data-runtime-preview-projection]")).toHaveClass(/is-frozen/);
  await expect(page.getByTestId("bridge-deliver-valid")).toBeDisabled();
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("Reconnect keeps the retained Preview stale until a fresh revision is adopted", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");
  await connectAndDeliverFirstPreview(page);
  await page.getByTestId("bridge-disconnect").click();

  await page.getByTestId("bridge-connect").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("ready");
  await expect(page.getByTestId("bridge-frozen-preview")).toHaveText("FROZEN / STALE");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText(
    "NEGOTIATED_PREVIEW_AWAITS_FRESH_REVISION",
  );
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");

  await page.getByTestId("bridge-deliver-valid").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("ready");
  await expect(page.getByTestId("bridge-frozen-preview")).toHaveText("NOT FROZEN");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText("NONE");
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p2");
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("Runtime restart exposes a new Epoch and requires an explicit fresh binding", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");
  await connectAndDeliverFirstPreview(page);

  await page.getByTestId("bridge-restart-runtime").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("invalid");
  await expect(page.getByTestId("bridge-runtime-epoch")).toHaveText("runtime-epoch-0002");
  await expect(page.getByTestId("bridge-active-epoch")).toHaveText("UNBOUND");
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("NONE");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText(
    "RUNTIME_RESTART_REQUIRES_FRESH_BINDING",
  );
  await expect(page.getByTestId("bridge-deliver-valid")).toBeDisabled();

  await page.getByTestId("bridge-connect").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("ready");
  await expect(page.getByTestId("bridge-active-epoch")).toHaveText("runtime-epoch-0002");
  await page.getByTestId("bridge-deliver-valid").click();
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("degraded capability and out-of-order paths remain explicit", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  const externalRequests = trackExternalRequests(page);
  await openTopology(page, "hybrid");

  await page.getByTestId("bridge-negotiate-degraded").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("degraded");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText(
    "MISSING_CAPABILITY:preview.read.v1",
  );
  await expect(page.getByTestId("bridge-capabilities").locator(".is-missing")).toHaveCount(1);
  await expect(page.getByTestId("bridge-deliver-valid")).toBeDisabled();

  await page.getByTestId("bridge-connect").click();
  await page.getByTestId("bridge-deliver-valid").click();
  await page.getByTestId("bridge-deliver-out-of-order").click();
  await expect(page.getByTestId("bridge-connection-state")).toHaveText("stale");
  await expect(page.getByTestId("bridge-reject-reason")).toHaveText(
    "OUT_OF_ORDER_PREVIEW_REVISION:last=p1,received=p0",
  );
  await expect(page.getByTestId("bridge-last-preview-revision")).toHaveText("p1");
  expect(failures).toEqual([]);
  expect(externalRequests).toEqual([]);
});

for (const topology of ["developer", "embedded"]) {
  test(`${topology} baseline has no G03B surface and remains error-free`, async ({ page }) => {
    const failures = trackBrowserFailures(page);
    const externalRequests = trackExternalRequests(page);
    await openTopology(page, topology);
    await expect(page.getByTestId("bridge-panel")).toHaveCount(0);
    await expect(page.getByText("Hierarchy", { exact: true })).toBeVisible();
    await expect(page.getByText("Command History", { exact: true })).toBeVisible();
    await expect(page.locator("[data-revision-footer]")).toHaveText("r12 / p0");
    expect(failures).toEqual([]);
    expect(externalRequests).toEqual([]);
  });
}
