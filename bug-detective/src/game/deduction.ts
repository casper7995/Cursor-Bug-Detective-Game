import type { AnomalyId } from "../scene/anomalies";
import type { NotebookState } from "./notebook";

interface Evidence {
  observation: string;
  sources: readonly [string, string, string];
  record: string;
  alternative: string;
}

// The first source contains the corroborating record. The envelope shuffles the tabs.
export const evidence: Record<AnomalyId, Evidence> = {
  "clock-ccw": {
    observation: "A fleck of dye circles the middle well. The level stays steady.",
    sources: ["Dye rotation log", "Drain valve service", "Glassware inventory"],
    record: "The control sample turns clockwise. Today's tracer passes the same marks in reverse order.",
    alternative: "Tray drains in the wrong direction",
  },
  "calendar-tomorrow": {
    observation: "The month and day on the desk calendar disagree with the case stamp.",
    sources: ["Intake date stamp", "Calendar print order", "Attendance sheet"],
    record: "The displayed date is the day after intake, including at a month boundary.",
    alternative: "Calendar shows yesterday",
  },
  "mug-name": {
    observation: "Someone printed YOU across the mug.",
    sources: ["Personalization slip", "Glaze sample", "Coffee order"],
    record: "The print order identifies the investigator assigned to this desk as the recipient.",
    alternative: "Mug has the boss's name",
  },
  "monitor-reflection": {
    observation: "There is a second room in the dark glass.",
    sources: ["Room survey", "Video latency log", "Cable inventory"],
    record: "The survey places the wall on the opposite side. Even yesterday's footage has the desk's actual layout.",
    alternative: "Monitor is running yesterday's feed",
  },
  "photo-self": {
    observation: "A portrait looks out from the case file.",
    sources: ["Intake portrait", "Fingerprint card", "Paper stock order"],
    record: "The sitter matches the investigator who opened this file.",
    alternative: "Case file is the wrong case",
  },
  "sticky-warning": {
    observation: "A handwritten message has appeared inside the envelope.",
    sources: ["Note transcription", "Seal impression", "Postage receipt"],
    record: "The final words read “behind you.” The writer is warning the reader.",
    alternative: "Envelope has footsteps fading in red pen",
  },
  "pen-floating": {
    observation: "Light passes between the case file and the desk.",
    sources: ["Support inspection", "Staple count", "Paper weight"],
    record: "A probe passed under the entire sheet. It touched no support.",
    alternative: "Case file is propped on something invisible",
  },
  "steam-down": {
    observation: "A pale plume curls below the rim of the mug.",
    sources: ["Vapour trace", "Spill report", "Ice delivery"],
    record: "The tracer follows vapour down the outside. The liquid level stays steady.",
    alternative: "Coffee is overflowing",
  },
  "blank-book": {
    observation: "The case sheet has a heading and an empty body.",
    sources: ["Printer proof", "Folder inventory", "Binding inspection"],
    record: "The proof contains an empty body field. No correction fluid or torn page obscures the print.",
    alternative: "Case file has every line whited-out",
  },
  "keyboard-extra-key": {
    observation: "A red key stands above the regular rows.",
    sources: ["Switch inventory", "Paint swatch", "USB wiring plan"],
    record: "Every standard switch is present. The red cap has a separate switch of its own.",
    alternative: "Keyboard has a painted key",
  },
};

export function clueCount(nb: NotebookState): number {
  return [nb.runner, nb.sentence, nb.errand, nb.tamper, nb.record].filter(Boolean).length;
}

export function canAccuse(nb: NotebookState): boolean {
  return Boolean(nb.observation) && clueCount(nb) > 0;
}
