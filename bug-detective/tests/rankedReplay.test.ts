import { expect, it } from "vitest";
import { fallbackSeed } from "../src/api/seedClient";
import { CASE_CATALOG } from "../src/game/caseCatalog";
import { evidence } from "../src/game/deduction";
import type { DefenseEvent, RunnerFrame } from "../src/game/rankedReplay";
import { createLaneDefenseRuntime, laneDefenseDeployToLane, laneDefenseDeskScore, namespacedSeed, stepLaneDefenseRuntime } from "../src/minigames/errand/round";
import { pickTemplate } from "../src/minigames/sentence/templates";
import { buildTamperRound, scoreTamperRound } from "../src/minigames/tamper/round";
import { createRunnerSimWithSeed, DEFAULT_DAILY_GOAL_SCROLL, RUNNER_DRAW, stepRunnerSim } from "../src/minigames/runner/sim";
import { InvalidRun, verifyRun, type Board } from "../worker/verify";

const date = "2026-12-02";
const def = CASE_CATALOG.find(c => c.id === "clock-ccw")!;
function daily(stations: Record<string, unknown>, elapsedMs = 120000) {
  return verifyRun("daily", date, { answer: def.correctChoice, observation: evidence[def.id].observation, source: null, stations }, elapsedMs);
}

it("reconstructs sentence and tampering bonuses using the scheduled prompts and verdicts", () => {
  const sentence = pickTemplate(namespacedSeed(0xb1c2d3e4, "sentence:" + def.gameClueWords.sentence), def.id);
  const rows = sentence.slots.map(slot => slot.rowOrder.indexOf("blue"));
  expect(daily({sentence:rows})).toMatchObject({ score:1200, cluesUsed:1 });
  const round = buildTamperRound(namespacedSeed(0x9e3779b1, "tamper:" + def.gameClueWords.tamper));
  const verdicts = round.calls.map(call => call.bugbotIsLying
    ? {kind:"disagree-point" as const, spotId:call.tamperedSpotId} : {kind:"agree" as const});
  const fractions = round.calls.map(() => 0.5);
  const expected = scoreTamperRound(round, verdicts, fractions).score;
  expect(daily({sentence:rows, tamper:{verdicts,fractions}})).toMatchObject({score:Math.round(1200 + expected/4), cluesUsed:2});
  expect(() => daily({sentence:rows}, 500)).toThrow(InvalidRun);
  expect(() => daily({tamper:{verdicts,fractions}}, 500)).toThrow(InvalidRun);
  expect(() => daily({sentence:rows.map(() => -1)})).toThrow(InvalidRun);
  expect(() => daily({tamper:{verdicts, fractions:[2, ...fractions.slice(1)]}})).toThrow(InvalidRun);
});

it("replays lane deployments and rejects an impossible duration", () => {
  let rt = createLaneDefenseRuntime(namespacedSeed(0xa0b1c2d3, "errand:" + def.gameClueWords.errand));
  const events: DefenseEvent[] = [];
  while (!rt.defeated && !rt.clueLocked && rt.elapsed < 90) {
    for (const lane of [0,1,2] as const) {
      if (rt.placed.some(p => p.lane === lane)) continue;
      const next = laneDefenseDeployToLane(rt,lane);
      if (next !== rt) events.push((["lane0","lane1","lane2"] as const)[lane]);
      rt = next;
    }
    events.push(0.05);
    rt = stepLaneDefenseRuntime(rt,0.05);
  }
  expect(rt.clueLocked).toBe(true);
  expect(daily({errand:events}).score).toBe(Math.round(950 + laneDefenseDeskScore(rt)/4));
  expect(() => daily({errand:events},0)).toThrow(InvalidRun);
});

function playRunner(mode: Board, attempt: number) {
  const cfg = {...RUNNER_DRAW, dailyGoalDistance:DEFAULT_DAILY_GOAL_SCROLL};
  let sim = createRunnerSimWithSeed((fallbackSeed(date) + attempt*0x9e3779b9) >>> 0, mode, cfg, def.id);
  const frames: RunnerFrame[] = [];
  for (let i=0; i<20000 && !sim.failed; i++) {
    const jump = mode === "daily" && sim.grounded && i%10 === 0;
    const boost = mode === "daily";
    frames.push([1/120, Number(jump) + 2*Number(boost)]);
    sim = stepRunnerSim(sim,1/120,jump,boost,cfg);
    if (mode === "daily" && sim.dailyLineCrossed && sim.maxClimbM >= 100) break;
  }
  return {sim, replay:{attempt,frames}};
}

it("uses the simulated endless climb and rejects unfinished and out-of-range frames", () => {
  const {sim,replay} = playRunner("endless",0);
  expect(verifyRun("endless",date,{runner:replay},120000)).toEqual({score:Math.floor(sim.maxClimbM), cluesUsed:0, elapsedMs:Math.round(sim.elapsedMs)});
  for (const frames of [replay.frames.slice(0,-1), [[0.2,0]], [[0.01,4]]]) {
    expect(() => verifyRun("endless", date, {runner:{attempt:0,frames}},120000)).toThrow(InvalidRun);
  }
});

it("replays the daily course including restarts and awards the actual height bonus", () => {
  for (let attempt=0; attempt<200; attempt++) {
    const {sim,replay} = playRunner("daily",attempt);
    if (sim.failed || !sim.dailyLineCrossed || sim.maxClimbM < 100) continue;
    const bonus = Math.min(1000,Math.floor(sim.maxClimbM)*5);
    expect(daily({runner:replay}).score).toBe(Math.round(950 + bonus/4));
    return;
  }
  throw Error("fixture did not clear a daily course");
});
