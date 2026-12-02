// Runs a fresh native Safari WebDriver session against the game and local ranked Worker.
import assert from "node:assert/strict";

const base = process.env.BUG_DETECTIVE_PREVIEW_URL || "http://127.0.0.1:5175/";
const driver = "http://127.0.0.1:4444";
async function request(method, path, body) {
  const response = await fetch(driver + path, {
    method, headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(90000),
  });
  const { value } = await response.json();
  if (!response.ok) throw Error(`${method} ${path}: ${value.error} — ${value.message}`);
  return value;
}

const session = await request("POST", "/session", { capabilities: { alwaysMatch: { browserName: "safari" } } });
const path = "/session/" + session.sessionId;
const post = (endpoint, body) => request("POST", path + endpoint, body);
async function find(using, value) {
  const element = await post("/element", { using, value });
  return element["element-6066-11e4-a52e-4f735466cecf"];
}
async function click(using, value) {
  const id = await find(using, value);
  await post("/element/" + id + "/click", {});
  console.log("Activated", value);
}
try {
  await post("/timeouts", { implicit: 35000, pageLoad: 60000 });
  const url = new URL(base);
  url.searchParams.set("date", "2026-12-02");
  await post("/url", { url: url.href });
  await click("xpath", "//button[contains(., 'Go straight to desk')]");
  await click("css selector", ".bd-field-notebook > summary");
  await click("css selector", "select option[value='reagent-tray']");
  await click("xpath", "//button[contains(., 'Pin observation')]");
  await click("xpath", "//summary[contains(., 'Search envelope records')]");
  await click("xpath", "//button[contains(., 'Dye rotation log')]");
  await click("xpath", "//button[contains(., 'Make the call')]");
  await click("xpath", "//button[contains(., 'swirl runs backwards')]");
  const mine = await find("xpath", "//*[not(*) and contains(., '(you)')]");
  const text = await request("GET", path + "/element/" + mine + "/text");
  assert.match(text, /\(you\)$/);
  console.log(`Safari ${session.capabilities.browserVersion} displayed the confirmed ranked row.`);
} finally {
  await request("DELETE", path);
}
