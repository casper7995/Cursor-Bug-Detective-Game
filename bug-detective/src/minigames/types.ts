import type { StationReplays } from "../game/rankedReplay";
/** Shared outcome from desk mini-games (runner uses RunnerRunOutcome). */
export interface MiniGameOutcome {
  readonly replay: StationReplays["sentence" | "errand" | "tamper"] | null;
  readonly clueToken: string;
  /** 0..1000 — how cleanly the player solved it. */
  readonly score: number;
}
