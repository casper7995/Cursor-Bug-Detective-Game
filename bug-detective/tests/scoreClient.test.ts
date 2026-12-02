import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGINAL_FETCH = globalThis.fetch;

describe("scoreClient runner board", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("VITE_LEADERBOARD_API", "https://leaderboard.test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis.fetch = ORIGINAL_FETCH;
  });

  it("posts and reads the deduction score on its own daily board", async () => {
    const requests: Request[] = [];
    globalThis.fetch = async (url, options) => {
      const request = new Request(url, options);
      requests.push(request);
      return Response.json(request.method === "POST" ? { rank: 1 } : { scores: [] });
    };
    const { postScore, fetchLeaderboard } = await import("../src/api/scoreClient");
    await postScore({ date: "2026-12-02", score: 1000, cluesUsed: 1, elapsedMs: 5000, name: "test" });
    await fetchLeaderboard("2026-12-02");
    expect((await requests[0]!.json()).puzzleId).toBe("bug-detective-v2");
    expect(new URL(requests[1]!.url).searchParams.get("puzzleId")).toBe("bug-detective-v2");
  });

  it("posts endless runner scores with a separate puzzleId", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ rank: 3 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const { postScore } = await import("../src/api/scoreClient");

    // @ts-expect-error feature under test: second argument selects leaderboard
    await postScore(
      {
        date: "2026-04-19",
        score: 1234,
        cluesUsed: 0,
        elapsedMs: 42000,
        name: "runner",
      },
      "bug-detective-runner-v1",
    );

    const body = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as {
      puzzleId?: string;
    };
    expect(body.puzzleId).toBe("bug-detective-runner-v1");
  });

  it("fetches a separate endless runner leaderboard when requested", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ scores: [] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const { fetchLeaderboard } = await import("../src/api/scoreClient");

    // @ts-expect-error feature under test: second argument selects leaderboard
    await fetchLeaderboard("2026-04-19", "bug-detective-runner-v1");

    const url = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(url).toContain("puzzleId=bug-detective-runner-v1");
  });
});
