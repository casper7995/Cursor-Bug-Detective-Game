import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Miniflare } from "miniflare";
import { createLocalWorker } from "../scripts/local-worker.mjs";
import { CASE_CATALOG } from "../src/game/caseCatalog";
import { evidence } from "../src/game/deduction";
import type { RankedSnapshot } from "../src/api/rankedClient";

const date = "2026-12-02";
const path = "/ranked/daily/" + date;
const clock = CASE_CATALOG.find(def => def.id === "clock-ccw")!;
const proof = {
  answer: clock.correctChoice, observation: evidence[clock.id].observation,
  source: evidence[clock.id].sources[0], stations: {},
};
let mf: Miniflare;
beforeAll(async () => {
  mf = await createLocalWorker();
});
afterAll(() => mf.dispose());

function call(route: string, body?: unknown) {
  return mf.dispatchFetch("http://local" + route, body === undefined ? {} : {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
}

it("commits concurrent runs and duplicate finishes once, and returns every player's actual rank", async () => {
  const runs = Array.from({length: 14}, () => ({runId: crypto.randomUUID(), name: "same name", proof}));
  await Promise.all(runs.map(async ({runId}) => expect((await call(path + "/start", {runId})).ok).toBe(true)));
  const firstPass = await Promise.all([...runs, runs[0]!].map(run => call(path + "/finish", run)));
  expect(firstPass.every(r => r.ok)).toBe(true);
  // Once all writes have landed, retry every acknowledgment and read the settled standings.
  const boards = await Promise.all(runs.map(async run => (await call(path + "/finish", run)).json() as Promise<RankedSnapshot>));
  expect(boards.map(b => b.mine!.rank).sort((a,b) => a-b)).toEqual(runs.map((_, i) => i+1));
  boards.forEach((board, i) => {
    expect(board.scores).toHaveLength(10);
    const mine = board.mine!;
    expect(mine.entry).toMatchObject({ id: runs[i]!.runId, score: 1000, cluesUsed: 1 });
    if (mine.rank <= 10) expect(board.scores[mine.rank - 1]).toEqual(mine.entry);
    else expect(board.scores).not.toContainEqual(mine.entry);
  });
  expect((await call(path + "/finish", {...runs[0], name:"changed"})).status).toBe(409);
  expect(await (await call("/ranked/endless/" + date)).json()).toEqual({scores:[], mine:null});
  expect(await (await call("/ranked/daily/2026-12-03")).json()).toEqual({scores:[], mine:null});
});

it("requires a started run and the scheduled evidence, and computes its own score and time", async () => {
  const runId = crypto.randomUUID();
  const request = {runId, name:"tester", proof, score:999999, elapsedMs:999999, cluesUsed:0};
  expect((await call(path + "/finish", request)).status).toBe(404);
  await call(path + "/start", {runId});
  for (const override of [{answer:"wrong"}, {observation:"wrong"}, {source:"wrong"}, {source:null}, {stations:{unknown:1000}}]) {
    expect((await call(path + "/finish", {...request, proof:{...proof,...override}})).status).toBe(400);
  }
  const response = await call(path + "/finish", request);
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  const {mine} = await response.json() as RankedSnapshot;
  expect(mine?.entry).toMatchObject({id:runId, score:1000, cluesUsed:1});
  expect(mine!.entry.elapsedMs).toBeLessThan(999999);
  expect((await call("/ranked/daily/2026-02-31")).status).toBe(404);
});

it("recovers a committed submission after the Worker restarts", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ranked-storage-"));
  const runId = crypto.randomUUID();
  let instance: Miniflare | undefined;
  const post = (action: string, body: unknown) => instance!.dispatchFetch("http://local" + path + "/" + action, {
    method: "POST", body: JSON.stringify(body),
  });
  try {
    instance = await createLocalWorker(dir);
    expect((await post("start", {runId})).ok).toBe(true);
    const submission = {runId, name:"returning", proof};
    const before = await (await post("finish", submission)).json();
    await instance!.dispose();
    instance = await createLocalWorker(dir);
    const after = await (await post("finish", submission)).json() as RankedSnapshot;
    expect(after.mine?.entry.id).toBe(runId);
    expect(after).toEqual(before);
  } finally {
    await instance?.dispose();
    await rm(dir, {recursive:true, force:true});
  }
});

it("bounds request sizes and validates dates before writing a board", async () => {
  expect((await call(path + "/start", {runId:"invalid"})).status).toBe(400);
  expect((await call(path + "/start", {runId:crypto.randomUUID(), name:"x".repeat(300)})).status).toBe(413);
  expect((await call(path + "/finish", {payload:"x".repeat(3 * 1024 * 1024)})).status).toBe(413);
  expect((await call("/ranked/endless/2026-02-29")).status).toBe(404);
  expect((await call(path + "/start")).status).toBe(405);
});
