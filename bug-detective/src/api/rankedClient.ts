import type { NotebookState } from "../game/notebook";

const API = (import.meta.env.VITE_LEADERBOARD_API ?? "").replace(/\/$/, "");
export type RankedMode = "daily" | "endless";
export interface RankedEntry {
  id: string;
  name: string;
  score: number;
  cluesUsed: number;
  elapsedMs: number;
}
export interface RankedSnapshot {
  scores: RankedEntry[];
  mine: { rank: number; entry: RankedEntry } | null;
}
interface Run {
  path: string;
  id: string;
}

async function request<T>(path: string, data?: unknown): Promise<T | null> {
  if (!API) return null;
  const body = data === undefined ? undefined : JSON.stringify(data);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const init: RequestInit = { signal: AbortSignal.timeout(8000) };
      if (body !== undefined) Object.assign(init, { method: "POST", headers: { "content-type": "application/json" }, body });
      const res = await fetch(API + path, init);
      if (res.ok) return await res.json() as T;
      if (res.status < 500) return null;
    } catch { /* A lost acknowledgment is safe to retry with the same body. */ }
  }
  return null;
}

export async function beginRankedRun(mode: RankedMode, date: string): Promise<Run | null> {
  if (!API || !globalThis.crypto?.randomUUID) return null;
  const path = `/ranked/${mode}/${date}`;
  const id = crypto.randomUUID();
  const started = await request<{runId: string}>(path + "/start", { runId: id });
  return started?.runId === id ? { path, id } : null;
}

export async function finishRankedRun(start: Promise<Run | null>, name: string, proof: unknown) {
  const run = await start;
  if (!run) return null;
  const board = await request<RankedSnapshot>(run.path + "/finish", { runId: run.id, name, proof });
  if (!Array.isArray(board?.scores) || board.mine?.entry?.id !== run.id) return null;
  return board;
}

export async function getDailyBoard(date: string): Promise<RankedSnapshot | null> {
  const board = await request<RankedSnapshot>(`/ranked/daily/${date}`);
  return Array.isArray(board?.scores) ? { scores: board.scores, mine: null } : null;
}

export function dailyProof(notebook: NotebookState, answer: string, source: string) {
  const stations: Record<string, unknown> = {};
  for (const slot of ["runner", "sentence", "tamper", "errand"] as const) {
    const page = notebook[slot];
    if (!page) continue;
    if (!page.replay) return null;
    stations[slot] = page.replay;
  }
  return { answer, observation: notebook.observation, source: notebook.record ? source : null, stations };
}
