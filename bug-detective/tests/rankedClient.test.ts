import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("VITE_LEADERBOARD_API", "https://ranked.test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("keeps one ID when starting again after a lost response", async () => {
  const attempts: string[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    const id = JSON.parse(String(init.body)).runId;
    attempts.push(id);
    if (attempts.length === 1) throw Error("lost acknowledgment");
    return Response.json({runId:id});
  });
  const {beginRankedRun} = await import("../src/api/rankedClient");
  const run = await beginRankedRun("daily","2026-12-02");
  expect(run).not.toBeNull();
  expect(attempts).toEqual([run!.id,run!.id]);
});

it("keeps a result local when an acknowledgment names another run", async () => {
  const {finishRankedRun, getDailyBoard} = await import("../src/api/rankedClient");
  const run = {id:crypto.randomUUID(), path:"/ranked/daily/2026-12-02"};
  vi.stubGlobal("fetch", () => Response.json({scores:[],mine:{rank:1,entry:{id:"someone else"}}}));
  expect(await finishRankedRun(Promise.resolve(run),"same name",{})).toBeNull();
  expect(await getDailyBoard("2026-12-02")).toEqual({scores:[], mine:null});
});

it("plays locally with no API or no replay for a claimed bonus", async () => {
  vi.stubEnv("VITE_LEADERBOARD_API", "");
  const fetch = vi.fn();
  vi.stubGlobal("fetch",fetch);
  const {beginRankedRun, dailyProof, getDailyBoard} = await import("../src/api/rankedClient");
  expect(await beginRankedRun("daily","2026-12-02")).toBeNull();
  expect(await getDailyBoard("2026-12-02")).toBeNull();
  expect(dailyProof({runner:{clueToken:"test",gameScore:500,solvedAtMs:1,replay:null}},"answer","source")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
