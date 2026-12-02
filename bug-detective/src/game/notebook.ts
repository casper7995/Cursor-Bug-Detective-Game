import type { StationReplays } from "./rankedReplay";
export type NotebookSlot = "runner" | "sentence" | "errand" | "tamper";

export interface NotebookPage {
  readonly clueToken: string;
  /** 0..1000 */
  readonly gameScore: number;
  readonly replay?: StationReplays[NotebookSlot] | null;
  readonly solvedAtMs: number;
}

export type NotebookState = Partial<Record<NotebookSlot, NotebookPage>> & {
  readonly observation?: string;
  readonly record?: boolean;
};
