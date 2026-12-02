import { expect, it } from "vitest";
import type { RankedSnapshot } from "../src/api/rankedClient";
import { fallbackSeed } from "../src/api/seedClient";
import { CASE_CATALOG } from "../src/game/caseCatalog";
import { scheduledCase } from "../src/game/caseSchedule";
import { evidence } from "../src/game/deduction";
import type { RunnerFrame } from "../src/game/rankedReplay";
import { createRunnerSimWithSeed, DEFAULT_DAILY_GOAL_SCROLL, RUNNER_DRAW, stepRunnerSim } from "../src/minigames/runner/sim";

// This opt-in smoke writes one QA score per board to the specified staging service.
const api = process.env.BUG_DETECTIVE_STAGING_API;
const date = "2026-12-02";
const def = CASE_CATALOG.find(c => c.id === scheduledCase(date))!;
const record = evidence[def.id];

async function request(path: string, body?: string) {
  const response = await fetch(new URL(path, api), body === undefined ? {} : {
    method: "POST", headers: { "content-type": "application/json" }, body,
  });
  expect(response.status, path).toBe(200);
  return response.json();
}

it.skipIf(!api).each(["daily", "endless"] as const)("saves and acknowledges the same %s finish twice", async board => {
  const path = `/ranked/${board}/${date}`;
  const runId = crypto.randomUUID();
  expect(await request(path + "/start", JSON.stringify({ runId }))).toEqual({ runId });
  let proof: unknown = { answer: def.correctChoice, observation: record.observation, source: record.sources[0], stations: {} };
  let climb: number | undefined;
  if (board === "endless") {
    const cfg = { ...RUNNER_DRAW, dailyGoalDistance: DEFAULT_DAILY_GOAL_SCROLL };
    let sim = createRunnerSimWithSeed(fallbackSeed(date), "endless", cfg, def.id);
    const frames: RunnerFrame[] = [];
    while (!sim.failed && frames.length < 3600) {
      frames.push([1 / 60, 0]);
      sim = stepRunnerSim(sim, 1 / 60, false, false, cfg);
    }
    expect(sim.failed).toBe(true);
    await new Promise(resolve => setTimeout(resolve, Math.ceil(sim.elapsedMs)));
    proof = { runner: { attempt: 0, frames } };
    climb = Math.floor(sim.maxClimbM);
  }
  const body = JSON.stringify({ runId, name: "staging QA", proof });
  const accepted = await request(path + "/finish", body) as RankedSnapshot;
  const retry = await request(path + "/finish", body) as RankedSnapshot;
  expect(accepted.mine?.entry.id).toBe(runId);
  expect(retry.mine?.entry).toEqual(accepted.mine!.entry);
  expect(retry.mine!.rank).toBeGreaterThan(0);
  expect(retry.mine!.entry.cluesUsed).toBe(board === "daily" ? 1 : 0);
  const expectedScore = climb ?? Math.max(0, 1000 - 25 * Math.floor(retry.mine!.entry.elapsedMs / 60000));
  expect(retry.mine!.entry.score).toBe(expectedScore);
  const current = await request(path) as RankedSnapshot;
  if (retry.mine!.rank <= 10) {
    expect(retry.scores[retry.mine!.rank - 1]).toEqual(retry.mine!.entry);
    expect(current.scores.filter(row => row.id === runId)).toEqual([retry.mine!.entry]);
  }
}, 90000);
