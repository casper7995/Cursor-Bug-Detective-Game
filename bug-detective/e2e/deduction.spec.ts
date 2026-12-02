import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://vibej.am/**", route => route.abort());
});

test("fresh title handles a real WebGL initialization failure", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args: Parameters<typeof original>) {
      if (String(args[0]).startsWith("webgl")) return null;
      return original.apply(this, args);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "WebGL is required" })).toBeVisible();
  await expect(page.locator(".bd-title")).toHaveCount(0);
});

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "keyboard", () => {
    test.use({ hasTouch: touch, viewport: touch ? { width: 360, height: 640 } : { width: 1100, height: 720 } });
    test("earn evidence, make a call, and replay with an empty notebook", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.goto("/?date=2026-12-02");
      const activate = async (control: ReturnType<typeof page.getByRole>) => {
        await expect(control).toBeVisible({ timeout: 15000 });
        if (touch) await control.tap();
        else {
          // Traverse the actual document tab order, including native details and selects.
          for (let i = 0; i < 40; i++) {
            if (await control.evaluate(el => el === document.activeElement)) break;
            await page.keyboard.press("Tab");
          }
          await expect(control).toBeFocused();
          await page.keyboard.press("Enter");
        }
      };
      await activate(page.getByRole("button", { name: touch ? "Play simplified" : "Go straight to desk" }));
      const inspect = page.locator(".bd-field-notebook > summary");
      await expect(inspect).toBeVisible({ timeout: 45000 });
      await activate(inspect);
      const prop = page.getByLabel("Desk prop");
      if (touch) {
        await prop.selectOption("reagent-tray");
      } else {
        await page.keyboard.press("Tab");
        await expect(prop).toBeFocused();
        await page.keyboard.press("r");
      }
      await activate(page.getByRole("button", { name: "Pin observation" }));
      const call = page.getByRole("button", { name: "Make the call" });
      await expect(call).toBeDisabled();
      await activate(page.getByText("Search envelope records", { exact: true }));
      await activate(page.getByRole("button", { name: "Glassware inventory" }));
      await expect(call).toBeDisabled();
      await activate(page.getByRole("button", { name: "Dye rotation log" }));
      await activate(call);
      const answer = page.getByRole("button", { name: /swirl runs backwards/i });
      await expect(answer).toBeVisible();
      await activate(answer);
      await expect(page.getByText("you found it", { exact: true })).toBeVisible();
      if (touch) {
        const rankedName = page.getByText(/\(you\)$/);
        await expect(rankedName).toBeVisible();
        expect(await rankedName.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
      await activate(page.getByRole("button", { name: "play again" }));
      await expect(call).toBeDisabled();
      await expect(prop).toBeHidden();
      await activate(inspect);
      await expect(prop).toHaveValue("");
      await expect(page.getByText("Observation pinned.", { exact: true })).toBeHidden();
      expect(errors).toEqual([]);
    });
  });
}

test("leaving a loading station cancels its pending launch", async ({ page }) => {
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/sentence/sentenceSession.ts*", async route => {
    await hold;
    await route.continue();
  });
  await page.goto("/?portal=true&date=2026-12-02");
  await page.locator(".bd-field-notebook > summary").click();
  await page.getByText("Play a station", { exact: true }).click();
  const loaded = page.waitForResponse("**/sentence/sentenceSession.ts*");
  const requested = page.waitForRequest("**/sentence/sentenceSession.ts*");
  await page.getByRole("button", { name: "Word puzzle" }).click();
  await requested;
  await page.keyboard.press("Escape");
  release();
  await loaded;
  await expect(page.locator("#hud")).not.toHaveAttribute("inert", "");
  await page.locator(".bd-field-notebook > summary").click();
  await expect(page.getByLabel("Desk prop")).toBeVisible();
  await expect(page.locator(".bd-runner")).toHaveCount(0);
});

test.describe("runner touch controls", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("open the monitor, play, retry, and return to the desk", async ({ page }) => {
    await page.goto("/?date=2026-12-02&mobile=1");
    await page.getByRole("button", { name: "Play simplified" }).tap();
    await page.locator(".bd-field-notebook > summary").tap();
    await page.getByText("Play a station", { exact: true }).tap();
    await page.getByRole("button", { name: "Code runner" }).tap();
    await page.getByRole("button", { name: "Got it — start the run" }).tap();
    const controls = page.getByRole("group", { name: "Runner controls" });
    for (const name of ["Jump", "Hold boost", "Retry", "Exit run"]) {
      await controls.getByRole("button", { name }).tap();
    }
    await expect(controls).toHaveCount(0);
    await expect(page.locator("#hud")).not.toHaveAttribute("inert", "");
  });
});
