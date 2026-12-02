import type { RankedSnapshot } from "../api/rankedClient";
import { formatTime } from "../game/timer";

const STYLE_WRAP =
  "margin:0 0 16px;padding:12px 14px;background:#0f1218;border:1px solid rgba(232,239,255,0.08);border-radius:12px;font:13px ui-sans-serif,system-ui,sans-serif;";
const STYLE_TITLE =
  "font:600 12px ui-sans-serif,system-ui,sans-serif;text-transform:uppercase;letter-spacing:0.06em;color:#8696b6;margin:0 0 8px;";
const STYLE_ROW =
  "display:grid;grid-template-columns:22px minmax(0,1fr) 42px 34px 58px;gap:clamp(3px,1vw,8px);padding:5px 4px;border-radius:6px;align-items:center;";
const STYLE_HEADER_ROW = STYLE_ROW + "color:#5a6580;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;";
const STYLE_ROW_HIGHLIGHT = STYLE_ROW + "background:rgba(255,244,138,0.12);border:1px solid rgba(255,244,138,0.3);";
const STYLE_EMPTY =
  "color:#5a6580;font-style:italic;padding:8px 4px;font-size:13px;";

export function renderLeaderboardPanel(board: RankedSnapshot | null, localOnly: boolean): HTMLElement {
  const wrap = document.createElement("div");
  wrap.style.cssText = STYLE_WRAP;

  const title = document.createElement("div");
  title.style.cssText = STYLE_TITLE;
  title.textContent = "case leaderboard";
  wrap.appendChild(title);

  if (localOnly || !board || !board.scores.length) {
    const empty = document.createElement("div");
    empty.style.cssText = STYLE_EMPTY;
    empty.textContent = localOnly ? "Local result. This run has no confirmed rank."
      : !board ? "Leaderboard unavailable." : "No ranked scores yet.";
    wrap.appendChild(empty);
    if (!board?.scores.length) return wrap;
  }

  const header = document.createElement("div");
  header.style.cssText = STYLE_HEADER_ROW;
  for (const cell of ["#", "name", "score", "clues", "time"]) {
    const c = document.createElement("span");
    c.textContent = cell;
    header.appendChild(c);
  }
  wrap.appendChild(header);

  function appendEntry(rank: number, e: RankedSnapshot["scores"][number], mine: boolean) {
    const row = document.createElement("div");
    row.style.cssText = mine ? STYLE_ROW_HIGHLIGHT : STYLE_ROW;
    appendCell(row, String(rank));
    const name = appendCell(row, mine ? e.name + " (you)" : e.name);
    name.style.whiteSpace = "normal";
    name.style.overflowWrap = "anywhere";
    appendCell(row, String(e.score));
    appendCell(row, String(e.cluesUsed));
    appendCell(row, formatTime(e.elapsedMs));
    wrap.appendChild(row);
  }
  board.scores.forEach((e, i) => appendEntry(i + 1, e, board.mine?.entry.id === e.id));
  if (board.mine && board.mine.rank > board.scores.length) {
    const sep = document.createElement("div");
    sep.style.cssText = "color:#5a6580;text-align:center;padding:4px 0;font-size:11px;";
    sep.textContent = "···";
    wrap.appendChild(sep);
    appendEntry(board.mine.rank, board.mine.entry, true);
  }

  return wrap;
}

function appendCell(row: HTMLElement, text: string): HTMLSpanElement {
  const c = document.createElement("span");
  c.textContent = text;
  c.style.color = "#e8efff";
  c.style.fontFamily = "ui-monospace, monospace";
  c.style.fontSize = "13px";
  c.style.overflow = "hidden";
  c.style.textOverflow = "ellipsis";
  c.style.whiteSpace = "nowrap";
  row.appendChild(c);
  return c;
}

