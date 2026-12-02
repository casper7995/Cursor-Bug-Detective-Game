import { canAccuse } from "./deduction";
import { computeScore, type GameScoreBreakdown } from "./score";
import type { NotebookPage, NotebookSlot, NotebookState } from "./notebook";

export type { NotebookPage, NotebookSlot, NotebookState } from "./notebook";

export type RunnerMode = "daily" | "endless";

export type Phase =
  | { kind: "intro" }
  | {
      kind: "investigating";
      startedAt: number;
      notebook: NotebookState;
      /**
       * After the player clears the daily monitor run once, endless mode
       * unlocks and this flag stays true for the rest of the round.
       */
      monitorDailyClear: boolean;
    }
  | {
      kind: "runner";
      mode: RunnerMode;
      startedAt: number;
      notebook: NotebookState;
      investigatingStartedAt: number;
      monitorDailyClear: boolean;
    }
  | {
      kind: "answering";
      startedAt: number;
      /** Original investigating start time — preserved so cancelAnswering can
       *  resume the desk timer cleanly without giving the player a free reset. */
      investigatingStartedAt: number;
      notebook: NotebookState;
      elapsedMs: number;
      monitorDailyClear: boolean;
    }
  | {
      kind: "results";
      correct: boolean;
      score: number;
      notebook: NotebookState;
      elapsedMs: number;
      breakdown: GameScoreBreakdown;
      monitorDailyClear: boolean;
    };

export class GameState {
  phase: Phase = { kind: "intro" };

  enterInvestigating(now: number): void {
    this.phase = {
      kind: "investigating",
      startedAt: now,
      notebook: {},
      monitorDailyClear: false,
    };
  }

  pinObservation(observation: string): void {
    const p = this.phase;
    if (p.kind === "investigating") {
      this.phase = { ...p, notebook: { ...p.notebook, observation } };
    }
  }

  linkRecord(): void {
    const p = this.phase;
    if (p.kind === "investigating" && p.notebook.observation) {
      this.phase = { ...p, notebook: { ...p.notebook, record: true } };
    }
  }

  /** Pin or replace a notebook page while investigating or in runner pre-return. */
  pinNotebookPage(slot: NotebookSlot, page: NotebookPage): void {
    if (this.phase.kind === "investigating") {
      this.phase = {
        ...this.phase,
        notebook: { ...this.phase.notebook, [slot]: page },
      };
    } else if (this.phase.kind === "runner") {
      this.phase = {
        ...this.phase,
        monitorDailyClear: this.phase.monitorDailyClear || slot === "runner",
        notebook: { ...this.phase.notebook, [slot]: page },
      };
    }
  }

  enterRunner(now: number, mode: RunnerMode): boolean {
    if (this.phase.kind !== "investigating") return false;
    const p = this.phase;
    if (mode === "endless" && !p.monitorDailyClear) return false;
    this.phase = {
      kind: "runner",
      mode,
      startedAt: now,
      notebook: p.notebook,
      investigatingStartedAt: p.startedAt,
      monitorDailyClear: p.monitorDailyClear,
    };
    return true;
  }

  returnToInvestigatingFromRunner(updates: {
    monitorDailyClear?: boolean;
  }): Extract<Phase, { kind: "investigating" }> | null {
    if (this.phase.kind !== "runner") return null;
    const p = this.phase;
    const monitorDailyClear = updates.monitorDailyClear ?? p.monitorDailyClear;
    const nextPhase: Extract<Phase, { kind: "investigating" }> = {
      kind: "investigating",
      startedAt: p.investigatingStartedAt,
      notebook: p.notebook,
      monitorDailyClear,
    };
    this.phase = nextPhase;
    return nextPhase;
  }

  /** Opens the answer panel — with a desk observation and corroborating evidence. */
  enterAnswering(now: number): boolean {
    if (this.phase.kind !== "investigating") return false;
    if (!canAccuse(this.phase.notebook)) return false;
    const inv = this.phase;
    const elapsedMs = Math.max(0, now - inv.startedAt);
    this.phase = {
      kind: "answering",
      startedAt: now,
      investigatingStartedAt: inv.startedAt,
      notebook: inv.notebook,
      elapsedMs,
      monitorDailyClear: inv.monitorDailyClear,
    };
    return true;
  }

  /**
   * Cancel the answer panel and return to investigating without losing the
   * notebook or the original timer. Lets players keep researching after they
   * second-guess themselves at the case-file step.
   */
  cancelAnswering(): boolean {
    if (this.phase.kind !== "answering") return false;
    const ans = this.phase;
    this.phase = {
      kind: "investigating",
      startedAt: ans.investigatingStartedAt,
      notebook: ans.notebook,
      monitorDailyClear: ans.monitorDailyClear,
    };
    return true;
  }

  /** Player submitted final accusation (typed or legacy index match). */
  submit(correct: boolean): void {
    if (this.phase.kind !== "answering") return;
    const ans = this.phase;
    const { score, breakdown } = computeScore({
      correct,
      elapsedMs: ans.elapsedMs,
      notebook: ans.notebook,
    });
    this.phase = {
      kind: "results",
      correct,
      score,
      notebook: ans.notebook,
      elapsedMs: ans.elapsedMs,
      breakdown,
      monitorDailyClear: ans.monitorDailyClear,
    };
  }

  /** Leave results overlay and keep the same case + notebook (replay minis). */
  resumeInvestigatingFromResults(now: number): boolean {
    if (this.phase.kind !== "results") return false;
    const p = this.phase;
    this.phase = {
      kind: "investigating",
      startedAt: now - p.elapsedMs,
      notebook: p.notebook,
      monitorDailyClear: p.monitorDailyClear,
    };
    return true;
  }

  restart(): void {
    this.phase = { kind: "intro" };
  }
}

/** Helper for exhaustive switches on Phase.kind. */
export function assertNever(x: never): never {
  throw new Error(`unexpected phase: ${JSON.stringify(x)}`);
}
