import { expect, test } from "@playwright/test";

test("a lost finish acknowledgment retries the same run and displays the saved row", async ({ page }) => {
  await page.route("https://vibej.am/**", route => route.abort());
  const finishes: string[] = [];
  const board = "/__test_api__/ranked/daily/2026-12-12";
  await page.route("**" + board + "/finish", async route => {
    finishes.push(route.request().postData()!);
    if (finishes.length === 1) {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("failed");
    } else await route.continue();
  });
  await page.goto("/?portal=true&date=2026-12-12");
  await page.locator(".bd-field-notebook > summary").click();
  await page.getByLabel("Desk prop").selectOption("reagent-tray");
  await page.getByRole("button", { name: "Pin observation" }).click();
  await page.getByText("Search envelope records", { exact: true }).click();
  await page.getByRole("button", { name: "Dye rotation log" }).click();
  await page.getByRole("button", { name: "Make the call" }).click();
  const [acknowledgment] = await Promise.all([
    page.waitForResponse(response =>
      response.request().method() === "POST" && new URL(response.url()).pathname === board + "/finish"
    ),
    page.getByRole("button", { name: /swirl runs backwards/i }).click(),
  ]);
  expect(acknowledgment.ok()).toBe(true);
  await expect(page.getByText(/\(you\)$/)).toBeVisible();
  expect(finishes).toHaveLength(2);
  expect(finishes[0]).toBe(finishes[1]);
  const {runId} = JSON.parse(finishes[0]!);
  expect((await acknowledgment.json()).mine.entry.id).toBe(runId);
  const {scores} = await (await page.request.get(board)).json();
  expect(scores.filter((entry: {id:string}) => entry.id === runId)).toHaveLength(1);
});
