import { fallbackSeed, makeSeededRng } from "../api/seedClient";
import type { AnomalyId } from "../scene/anomalies";

// Version 2 starts on this UTC date. Keep this edition fixed for shared date links.
const firstDay = Date.UTC(2026, 11, 2);
const rotation: readonly AnomalyId[] = [
  "clock-ccw", "mug-name", "pen-floating", "monitor-reflection", "steam-down",
  "blank-book", "keyboard-extra-key", "sticky-warning", "calendar-tomorrow", "photo-self",
];

// Original array order is part of the v1 seed algorithm. A new case can
// now be added to the catalog without changing an archived date.
const originalPool: readonly AnomalyId[] = [
  "calendar-tomorrow", "mug-name", "clock-ccw", "monitor-reflection", "photo-self",
  "sticky-warning", "pen-floating", "steam-down", "blank-book", "keyboard-extra-key",
];

export function scheduledCase(date: string): AnomalyId | undefined {
  const timestamp = Date.parse(date + "T00:00:00Z");
  const day = (timestamp - firstDay) / 86_400_000;
  if (!Number.isInteger(day)) return undefined;
  if (day < 0) {
    const rng = makeSeededRng(fallbackSeed(date));
    return originalPool[Math.floor(rng() * originalPool.length)];
  }
  return rotation[day % rotation.length];
}
