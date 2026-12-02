import { fallbackSeed } from "../src/api/seedClient";
import { CASE_CATALOG, type CaseDescription } from "../src/game/caseCatalog";
import { scheduledCase } from "../src/game/caseSchedule";
import { canAccuse, clueCount, evidence } from "../src/game/deduction";
import type { NotebookState } from "../src/game/notebook";
import { MAX_REPLAY_EVENTS } from "../src/game/rankedReplay";
import { computeScore } from "../src/game/score";
import { createRunnerSimWithSeed, DEFAULT_DAILY_GOAL_SCROLL, RUNNER_DRAW, stepRunnerSim } from "../src/minigames/runner/sim";
import { createLaneDefenseRuntime, laneDefenseDeployToLane, laneDefenseDeskScore, laneDefensePromoteAgent, namespacedSeed, stepLaneDefenseRuntime } from "../src/minigames/errand/round";
import { pickTimeoutForSlot, SENTENCE_TIMING } from "../src/minigames/sentence/types";
import { TAMPER_TIMING } from "../src/minigames/tamper/types";
import { pickTemplate } from "../src/minigames/sentence/templates";
import { outcomeStrength, scoreSentenceRun } from "../src/minigames/sentence/scoring";
import { buildTamperRound, scoreTamperRound, tamperEarnsDeskClue } from "../src/minigames/tamper/round";
import type { CallVerdict } from "../src/minigames/tamper/types";

export type Board = "daily" | "endless";
export class InvalidRun extends Error {}
function check(condition: unknown): asserts condition {
  if (!condition) throw new InvalidRun("invalid run evidence");
}
export function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function frameDuration(value: unknown): value is number {
  return typeof value === "number" && value > 0 && value <= 0.05;
}
function runner(value: unknown, mode: Board, date: string, def: CaseDescription) {
  check(object(value) && typeof value.attempt === "number" && Number.isSafeInteger(value.attempt) && value.attempt >= 0);
  check(Array.isArray(value.frames) && value.frames.length <= MAX_REPLAY_EVENTS);
  const cfg = { ...RUNNER_DRAW, dailyGoalDistance: DEFAULT_DAILY_GOAL_SCROLL };
  const seed = (fallbackSeed(date) + value.attempt * 0x9e3779b9) >>> 0;
  let sim = createRunnerSimWithSeed(seed, mode, cfg, def.id);
  for (const frame of value.frames) {
    check(!sim.failed && Array.isArray(frame) && frame.length === 2);
    const [dt, buttons] = frame;
    check(frameDuration(dt) && Number.isInteger(buttons) && buttons >= 0 && buttons <= 3);
    sim = stepRunnerSim(sim, dt, Boolean(buttons & 1), Boolean(buttons & 2), cfg);
  }
  const height = Math.floor(sim.maxClimbM);
  if (mode === "endless") {
    check(sim.failed);
    return { score: height, ms: sim.elapsedMs };
  }
  const score = Math.min(1000, height * 5);
  check(sim.dailyLineCrossed && !sim.failed && score >= 500);
  return { score, ms: sim.elapsedMs };
}

function defense(value: unknown, word: string) {
  check(Array.isArray(value) && value.length <= MAX_REPLAY_EVENTS);
  let rt = createLaneDefenseRuntime(namespacedSeed(0xa0b1c2d3, `errand:${word}`));
  for (const event of value) {
    check(!rt.defeated);
    if (frameDuration(event)) rt = stepLaneDefenseRuntime(rt, event);
    else if (event === "fixer" || event === "reviewer" || event === "firewall") rt = laneDefensePromoteAgent(rt, event);
    else {
      check(event === "lane0" || event === "lane1" || event === "lane2");
      rt = laneDefenseDeployToLane(rt, event === "lane0" ? 0 : event === "lane1" ? 1 : 2);
    }
  }
  check(rt.clueLocked);
  return { score: laneDefenseDeskScore(rt), ms: rt.elapsed * 1000 };
}

function sentence(value: unknown, def: CaseDescription) {
  const seed = namespacedSeed(0xb1c2d3e4, `sentence:${def.gameClueWords.sentence}`);
  const { slots } = pickTemplate(seed, def.id);
  check(Array.isArray(value) && value.length === slots.length);
  const picks = slots.map((slot, sentenceIdx) => {
    const row = value[sentenceIdx];
    check(Number.isInteger(row) && row >= -1 && row < 3);
    return { sentenceIdx, color: row === -1 ? "idle" as const : slot.rowOrder[row]! };
  });
  const strength = outcomeStrength(picks);
  check(strength !== "none");
  const { score } = scoreSentenceRun(picks);
  const minimumSeconds = SENTENCE_TIMING.intro + slots.length * (SENTENCE_TIMING.typing + SENTENCE_TIMING.reveal)
    + picks.reduce((total, p) => total + (p.color === "idle" ? pickTimeoutForSlot(p.sentenceIdx) : 0), 0);
  return { score: strength === "partial" ? Math.floor(score / 2) : score, ms: minimumSeconds * 1000 };
}

function tamper(value: unknown, word: string) {
  const round = buildTamperRound(namespacedSeed(0x9e3779b1, `tamper:${word}`));
  check(object(value) && Array.isArray(value.verdicts) && Array.isArray(value.fractions));
  check(value.verdicts.length === round.calls.length && value.fractions.length === round.calls.length);
  const verdicts: CallVerdict[] = value.verdicts.map(v => {
    check(object(v));
    if (v.kind === "agree" || v.kind === "disagree") return { kind: v.kind };
    check(v.kind === "disagree-point" && typeof v.spotId === "string" && round.scene.spots.some(s => s.id === v.spotId));
    return { kind: v.kind, spotId: v.spotId };
  });
  check(value.fractions.every(f => typeof f === "number" && f >= 0 && f <= 1));
  const result = scoreTamperRound(round, verdicts, value.fractions);
  check(tamperEarnsDeskClue(result));
  // A plain disagreement may come from either input window. Use its shortest legal duration.
  const decisionSeconds = value.fractions.reduce((total, f, i) =>
    total + (1 - f) * (verdicts[i]!.kind === "agree" ? TAMPER_TIMING.call : TAMPER_TIMING.point), 0);
  const minimumSeconds = TAMPER_TIMING.intro + TAMPER_TIMING.read + round.calls.length * TAMPER_TIMING.verdict + decisionSeconds;
  return { score: result.score, ms: minimumSeconds * 1000 };
}

export function verifyRun(board: Board, date: string, proof: unknown, elapsedMs: number) {
  const def = CASE_CATALOG.find(c => c.id === scheduledCase(date));
  check(def && object(proof));
  if (board === "endless") {
    const run = runner(proof.runner, board, date, def);
    check(run.ms <= elapsedMs + 1000);
    return { score: run.score, cluesUsed: 0, elapsedMs: Math.round(run.ms) };
  }
  const expected = evidence[def.id];
  check(proof.answer === def.correctChoice && proof.observation === expected.observation);
  check(proof.source === null || proof.source === expected.sources[0]);
  check(object(proof.stations));
  const notebook: NotebookState = { observation: expected.observation, record: proof.source !== null };
  let simulatedMs = 0;
  for (const [slot, inputs] of Object.entries(proof.stations)) {
    check(slot === "runner" || slot === "errand" || slot === "sentence" || slot === "tamper");
    const result = slot === "runner" ? runner(inputs, "daily", date, def)
      : slot === "errand" ? defense(inputs, def.gameClueWords.errand)
      : slot === "sentence" ? sentence(inputs, def) : tamper(inputs, def.gameClueWords.tamper);
    simulatedMs += result.ms;
    notebook[slot] = { clueToken: def.gameClueWords[slot], gameScore: result.score, solvedAtMs: 0 };
  }
  check(canAccuse(notebook) && simulatedMs <= elapsedMs + 1000);
  return { score: computeScore({ correct: true, notebook, elapsedMs }).score, cluesUsed: clueCount(notebook), elapsedMs };
}
