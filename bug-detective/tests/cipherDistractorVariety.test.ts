/**
 * Objective proxy for "≥2 distractors plausibly fit the cipher phrase":
 * each distractor must share at least one significant token (≥3 chars,
 * alphanumeric) with the correct answer and/or one of the four cipher
 * tokens — so wrong picks are not random word salad relative to the case.
 */
import { describe, expect, it } from "vitest";
import { CASE_CATALOG, type CaseDescription } from "../src/game/caseCatalog";

function significantTokens(s: string): Set<string> {
  const out = new Set<string>();
  for (const raw of s.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length >= 3) out.add(raw);
  }
  return out;
}

function tokenOverlapScore(
  distractor: string,
  correctChoice: string,
  cipherTokens: readonly string[],
): number {
  const d = significantTokens(distractor);
  if (d.size === 0) return 0;
  const anchor = new Set<string>();
  for (const t of significantTokens(correctChoice)) anchor.add(t);
  for (const tok of cipherTokens) {
    for (const t of significantTokens(tok)) anchor.add(t);
  }
  let hits = 0;
  for (const x of d) {
    if (anchor.has(x)) hits++;
  }
  return hits;
}

function plausibleDistractorCount(
  entry: CaseDescription,
  minScore: number,
): number {
  const tokens = Object.values(entry.gameClueWords);
  let count = 0;
  for (const d of entry.distractorPool) {
    if (tokenOverlapScore(d, entry.correctChoice, tokens) >= minScore) {
      count++;
    }
  }
  return count;
}

describe("cipher distractor variety (objective)", () => {
  it("covers the case catalog", () => {
    expect(CASE_CATALOG.length).toBeGreaterThanOrEqual(10);
  });

  for (const e of CASE_CATALOG) {
    it(`anomaly ${e.id}: ≥2 distractors share semantic tokens with case + cipher`, () => {
      const minScore = 1;
      const count = plausibleDistractorCount(e, minScore);
      expect(
        count,
        `expected ≥2 plausible distractors for ${e.id} (overlap on ≥${minScore} significant token(s)); got ${count}. Pool=${JSON.stringify(e.distractorPool)}`,
      ).toBeGreaterThanOrEqual(2);
    });
  }
});
