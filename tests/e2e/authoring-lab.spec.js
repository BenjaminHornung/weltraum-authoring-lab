import { expect, test } from "@playwright/test";
import { openTopology, trackBrowserFailures } from "./support.js";

test("selection, gizmo, inspector, history, undo and redo share one visible mock flow", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  await openTopology(page, "developer");

  await page.getByTestId("hierarchy-cargo-stack").click();
  await expect(page.locator("[data-selected-id]")).toHaveText("entity:cargo-stack");
  await page.locator("[data-viewport-canvas]").click({ position: { x: 600, y: 285 } });
  await expect(page.locator("[data-selected-id]")).toHaveText("entity:habitat-module");

  await page.getByTestId("hierarchy-relay-tower").click();
  await expect(page.locator("[data-selected-id]")).toHaveText("entity:relay-tower");
  await expect(page.getByTestId("inspector-position-x")).toHaveValue("1.75");

  await page.getByTestId("gizmo-x").click();
  await expect(page.getByTestId("preview-state")).toContainText("PreparedChangeSet ready");
  await expect(page.getByTestId("inspector-position-x")).toHaveValue("2.5");

  await page.getByTestId("inspector-position-z").fill("-1.25");
  await page.getByTestId("inspector-position-z").press("Enter");
  await page.getByTestId("inspector-position-z").blur();
  await expect(page.getByTestId("inspector-position-z")).toHaveValue("-1");

  await page.getByTestId("commit-preview").click();
  await expect(page.getByTestId("command-timeline")).toContainText("Commit");
  await expect(page.getByTestId("command-timeline")).toContainText("receipt-0001");

  await page.getByTestId("undo").click();
  await expect(page.getByTestId("command-timeline")).toContainText("Undo");
  await page.getByTestId("redo").click();
  await expect(page.getByTestId("command-timeline")).toContainText("Redo");

  expect(failures).toEqual([]);
});

test("cancel restores committed Inspector state and issues focus their StableId", async ({ page }) => {
  const failures = trackBrowserFailures(page);
  await openTopology(page, "developer");

  await page.getByTestId("gizmo-y").click();
  await expect(page.getByTestId("inspector-position-y")).toHaveValue("2");
  await page.getByTestId("cancel-preview").click();
  await expect(page.getByTestId("inspector-position-y")).toHaveValue("1.25");
  await expect(page.getByTestId("preview-state")).toContainText("No active preview");

  await page.getByTestId("issue-002").click();
  await expect(page.locator("[data-selected-id]")).toHaveText("entity:solar-array");
  await expect(page.getByText("Solar Array 02", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Review selection" }).click();
  await expect(page.getByTestId("copilot-response")).toContainText("1 linked issue");

  expect(failures).toEqual([]);
});

for (const [topology, boundary] of [
  ["developer", "AUTHORING DESKTOP"],
  ["embedded", "HESTIA RUNTIME / EDIT MODE"],
  ["hybrid", "DEVELOPER SHELL ↔ RUNTIME PREVIEW"],
]) {
  test(`${topology} topology exposes the same fixture and explicit boundary`, async ({ page }) => {
    const failures = trackBrowserFailures(page);
    await openTopology(page, topology);
    await expect(page.getByText(boundary, { exact: true })).toBeVisible();
    await expect(page.getByText("Hierarchy", { exact: true })).toBeVisible();
    await expect(page.getByText("Inspector", { exact: true })).toBeVisible();
    await expect(page.getByText("Command History", { exact: true })).toBeVisible();
    await expect(page.getByText("Issue Browser", { exact: true })).toBeVisible();
    await expect(page.getByText("AI Copilot", { exact: true })).toBeVisible();
    expect(failures).toEqual([]);
  });
}
