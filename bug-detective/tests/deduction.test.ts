import { describe, it, expect } from "vitest";
import { fallbackSeed } from "../src/api/seedClient";
import { GameState } from "../src/game/gameState";
import { scheduledCase } from "../src/game/caseSchedule";
import { evidence, clueCount } from "../src/game/deduction";
import { ANOMALIES, pickAnomaly } from "../src/scene/anomalies";

describe("daily deduction", () => {
  it("keeps earlier date links and rotates all ten cases without adjacent repeats", () => {
    const legacy = "2026-04-21";
    expect(scheduledCase(legacy)).toBe("sticky-warning");
    expect(pickAnomaly(fallbackSeed(legacy), scheduledCase(legacy))).toEqual(pickAnomaly(fallbackSeed(legacy)));
    let previous = pickAnomaly(fallbackSeed("2026-12-01")).def.id;
    const cycle = new Set();
    for (let i = 0; i < 31; i++) {
      const date = new Date(Date.UTC(2026, 11, 2 + i)).toISOString().slice(0, 10);
      const id = pickAnomaly(fallbackSeed(date), scheduledCase(date)).def.id;
      expect(id).not.toBe(previous);
      if (i < 10) cycle.add(id);
      previous = id;
    }
    expect(cycle.size).toBe(10);
  });

  for (const def of ANOMALIES) {
    it(`supports both evidence paths for ${def.id}`, () => {
      const entry = evidence[def.id];
      const mystery = pickAnomaly(17, def.id);
      expect(mystery.choices[mystery.correctIndex]).toBe(def.correctChoice);
      expect(mystery.choices).toContain(entry.alternative);
      expect(new Set(mystery.choices).size).toBe(4);
      expect(new Set(entry.sources).size).toBe(3);
      for (const archive of [false, true]) {
        const state = new GameState();
        state.enterInvestigating(0);
        state.linkRecord();
        state.pinObservation(entry.observation);
        expect(state.enterAnswering(1)).toBe(false);
        if (archive) state.linkRecord();
        else state.pinNotebookPage("sentence", { clueToken: def.gameClueWords.sentence, gameScore: 800, solvedAtMs: 2 });
        expect(state.enterAnswering(3)).toBe(true);
        expect(state.cancelAnswering()).toBe(true);
        expect(state.enterAnswering(4)).toBe(true);
        state.submit(true);
        if (state.phase.kind !== "results") throw new Error("Expected results");
        expect(clueCount(state.phase.notebook)).toBe(1);
        state.enterInvestigating(5);
        expect(state.enterAnswering(6)).toBe(false);
      }
    });
  }
});
