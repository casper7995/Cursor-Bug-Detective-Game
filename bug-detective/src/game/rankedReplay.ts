import type { AgentKind } from "../minigames/errand/types";
import type { CallVerdict } from "../minigames/tamper/types";

export const MAX_REPLAY_EVENTS = 48_000;
export type RunnerFrame = [seconds: number, buttons: number];
export interface RunnerReplay { attempt: number; frames: RunnerFrame[] }
export type DefenseEvent = number | AgentKind | "lane0" | "lane1" | "lane2";
export interface StationReplays {
  runner: RunnerReplay;
  sentence: number[]; // displayed row index; -1 is an idle pick
  tamper: { verdicts: CallVerdict[]; fractions: number[] };
  errand: DefenseEvent[];
}

export class ReplayLog<T> {
  private events: T[] | null = [];
  append(event: T): void {
    if (this.events && this.events.length >= MAX_REPLAY_EVENTS) this.events = null;
    this.events?.push(event);
  }
  snapshot(): T[] | null { return this.events?.slice() ?? null; }
}
