import { evidence } from "../game/deduction";
import * as THREE from "three";
import { makeCaseFileBlankDeskTexture } from "../intro/pagePeel";
import {
  type DioramaObjects,
  calendarDate,
  makeCalendarTexture,
  makeMugLabelTexture,
  makeEvidenceEnvelopeTexture,
  makePhotoTexture,
} from "./desktopDiorama";
import { makeSeededRng } from "../api/seedClient";

import { CASE_CATALOG, type CaseDescription, type AnomalyId } from "../game/caseCatalog";
export type { AnomalyId } from "../game/caseCatalog";

export interface AnomalyDef extends CaseDescription {
  readonly apply: (objects: DioramaObjects, caseDate: Date) => void;
}

export interface PickedAnomaly {
  readonly def: AnomalyDef;
  /** 4 strings ordered for display in the answer panel (correct + 3 close distractors). */
  readonly choices: readonly string[];
  /** Index into `choices` of the correct answer. */
  readonly correctIndex: number;
}

// ---------------------------------------------------------------------
// Anomaly pool — 10 entries (spec target = 10 minimum).
// ---------------------------------------------------------------------

const mutations: Record<AnomalyId, AnomalyDef["apply"]> = {
  "calendar-tomorrow": (o, caseDate) => {
    const tomorrow = new Date(caseDate);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const tex = makeCalendarTexture(calendarDate(tomorrow));
    replaceMap(o.calendar, tex);
  },
  "mug-name": (o) => {
    const tex = makeMugLabelTexture("YOU");
    replaceMap(o.mugLabel, tex);
  },
  "clock-ccw": (o) => {
    o.flags.clockReverse = true;
  },
  "monitor-reflection": (o) => {
    o.monitorReflection.visible = true;
  },
  "photo-self": (o) => {
    const tex = makePhotoTexture("self");
    replaceMap(o.caseFileSheet, tex);
  },
  "sticky-warning": (o) => {
    const tex = makeEvidenceEnvelopeTexture("they're behind you");
    replaceMap(o.evidenceEnvelope, tex);
  },
  "pen-floating": (o) => {
    o.caseFileSheet.userData.floatActive = true;
  },
  "steam-down": (o) => {
    o.flags.steamDownward = true;
  },
  "blank-book": (o) => {
    const tex = makeCaseFileBlankDeskTexture(1024, 662);
    replaceMap(o.caseFileSheet, tex);
  },
  "keyboard-extra-key": (o) => {
    const extraKey = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xc1342f, roughness: 0.5 }),
    );
    extraKey.position.set(0.85, 0.07, -0.25);
    extraKey.castShadow = true;
    extraKey.userData.tag = "keyboard";
    o.keyboard.add(extraKey);
  },
};

export const ANOMALIES: readonly AnomalyDef[] = CASE_CATALOG.map(def => ({
  ...def, apply: mutations[def.id],
}));

// Picker: deterministic per seed.
// ---------------------------------------------------------------------

export function pickAnomaly(seed: number, scheduled?: AnomalyId): PickedAnomaly {
  const rng = makeSeededRng(seed);
  const defIndex = Math.floor(rng() * ANOMALIES.length);
  const def = ANOMALIES.find((entry) => entry.id === scheduled) ?? ANOMALIES[defIndex] ?? ANOMALIES[0];
  if (!def) throw new Error("ANOMALIES is empty");

  const clueTokens = [
    def.gameClueWords.runner,
    def.gameClueWords.sentence,
    def.gameClueWords.errand,
    def.gameClueWords.tamper,
  ].map((t) => t.toLowerCase());

  function overlapsClues(choice: string): boolean {
    const low = choice.toLowerCase();
    return clueTokens.some((tok) => tok.length >= 3 && low.includes(tok));
  }

  const pool = [...def.distractorPool];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = pool[i];
    const b = pool[j];
    if (a !== undefined && b !== undefined) {
      pool[i] = b;
      pool[j] = a;
    }
  }
  const ranked = [...pool].sort((a, b) => {
    const ao = overlapsClues(a) ? 1 : 0;
    const bo = overlapsClues(b) ? 1 : 0;
    return bo - ao;
  });
  // 3 distractors → 4-choice case file. Prefer rows that overlap the
  // four cipher clue tokens (they share a beat with the truth) so the
  // puzzle bites instead of being a giveaway.
  const overlapPick = ranked.filter((d) => overlapsClues(d));
  const restPick = ranked.filter((d) => !overlapPick.includes(d));
  const distractors: string[] = [evidence[def.id].alternative];
  for (const d of overlapPick) {
    if (distractors.length >= 3) break;
    if (!distractors.includes(d)) distractors.push(d);
  }
  for (const r of restPick) {
    if (distractors.length >= 3) break;
    if (!distractors.includes(r)) distractors.push(r);
  }

  // Build [correct, d1, d2] then shuffle deterministically; track correctIndex.
  const labeled: Array<{ text: string; isCorrect: boolean }> = [
    { text: def.correctChoice, isCorrect: true },
    ...distractors.map((d) => ({ text: d, isCorrect: false })),
  ];
  for (let i = labeled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = labeled[i];
    const b = labeled[j];
    if (a !== undefined && b !== undefined) {
      labeled[i] = b;
      labeled[j] = a;
    }
  }
  const choices = labeled.map((l) => l.text);
  const correctIndex = labeled.findIndex((l) => l.isCorrect);

  return { def, choices, correctIndex };
}

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------

function replaceMap(mesh: THREE.Mesh, tex: THREE.Texture): void {
  const mat = mesh.material;
  if (Array.isArray(mat)) {
    for (const m of mat) replaceMatMap(m, tex);
  } else {
    replaceMatMap(mat, tex);
  }
}

function replaceMatMap(mat: THREE.Material, tex: THREE.Texture): void {
  // MeshBasicMaterial / MeshStandardMaterial both have `map` at runtime; treat
  // as a structural assign without leaning on a union of both types.
  const m = mat as unknown as {
    map?: THREE.Texture | null;
    needsUpdate?: boolean;
  };
  if ("map" in m) {
    m.map = tex;
    m.needsUpdate = true;
  }
}
