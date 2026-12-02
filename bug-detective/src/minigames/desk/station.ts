import type { AnomalyDef } from "../../scene/anomalies";
import type { DeskMiniKind } from "../../scene/deskInteractionRouting";
import type { MiniGameOutcome } from "../types";

export interface DeskSession {
  attachPointer(root: HTMLElement): void;
  step(dtSec: number): void;
  getOutcome(): MiniGameOutcome | null;
  dispose(): void;
}

interface StationOptions {
  overlayCtx: CanvasRenderingContext2D;
  getOverlayViewport(): { cssW: number; cssH: number };
  onExit(): void;
}

export async function loadStation(kind: DeskMiniKind) {
  switch (kind) {
    case "sentence": {
      const { SentenceSession } = await import("../sentence/sentenceSession");
      return (opts: StationOptions, def: AnomalyDef): DeskSession =>
        new SentenceSession({ ...opts, clueWord: def.gameClueWords.sentence, anomalyId: def.id });
    }
    case "errand": {
      const { ErrandSession } = await import("../errand/errandSession");
      return (opts: StationOptions, def: AnomalyDef): DeskSession =>
        new ErrandSession({ ...opts, clueWord: def.gameClueWords.errand });
    }
    case "tamper": {
      const { TamperSession } = await import("../tamper/tamperSession");
      return (opts: StationOptions, def: AnomalyDef): DeskSession =>
        new TamperSession({ ...opts, clueWord: def.gameClueWords.tamper });
    }
  }
}
