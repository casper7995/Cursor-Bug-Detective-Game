/**
 * Cipher-clue rubric: for every anomaly, the four `gameClueWords` tokens must
 * be oblique — they must NOT appear as case-insensitive substrings of
 * `correctChoice` or of any `distractorPool` entry. Together they form a riddle,
 * not a paraphrase.
 *
 * We also enforce charset / length / mutual-uniqueness so the derivation
 * helpers in each minigame produce predictable tokens.
 */
import { describe, expect, it } from "vitest";

import { CASE_CATALOG } from "../src/game/caseCatalog";

describe("clue cipher rubric", () => {
  it("has at least 10 cases", () => {
    expect(CASE_CATALOG.length).toBeGreaterThanOrEqual(10);
  });

  for (const e of CASE_CATALOG) {
    describe(`anomaly ${e.id}`, () => {
      const tokens = Object.values(e.gameClueWords);

      it("each cipher token is 3–8 chars, A–Z only", () => {
        for (const t of tokens) {
          expect(t).toMatch(/^[A-Z]+$/);
          expect(t.length).toBeGreaterThanOrEqual(3);
          expect(t.length).toBeLessThanOrEqual(8);
        }
      });

      it("cipher tokens are mutually distinct within the anomaly", () => {
        expect(new Set(tokens).size).toBe(tokens.length);
      });

      it("no cipher token appears as substring of correctChoice", () => {
        const low = e.correctChoice.toLowerCase();
        for (const t of tokens) {
          expect(
            low.includes(t.toLowerCase()),
            `cipher token "${t}" leaks into correctChoice "${e.correctChoice}"`,
          ).toBe(false);
        }
      });

      it("no cipher token appears as substring of any distractor", () => {
        for (const d of e.distractorPool) {
          const low = d.toLowerCase();
          for (const t of tokens) {
            expect(
              low.includes(t.toLowerCase()),
              `cipher token "${t}" leaks into distractor "${d}"`,
            ).toBe(false);
          }
        }
      });

      it("distractorPool has at least 5 entries", () => {
        expect(e.distractorPool.length).toBeGreaterThanOrEqual(5);
      });
    });
  }
});
