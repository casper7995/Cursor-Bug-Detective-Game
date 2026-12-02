import { makeSeededRng } from "../api/seedClient";
import { clueCount, evidence } from "../game/deduction";
import type { NotebookState } from "../game/notebook";
import type { AnomalyDef } from "../scene/anomalies";

const props = [
  ["calendar", "Calendar", "The desk calendar shows the case date."],
  ["mug", "Mug", "An ordinary label wraps around the mug."],
  ["reagent-tray", "Reagent tray", "The dye follows the control swirl."],
  ["monitor-screen", "Monitor", "The glass reflects the room around you."],
  ["case-file", "Case file", "A printed case sheet rests on the desktop."],
  ["evidence-envelope", "Envelope", "The evidence envelope carries its usual markings."],
  ["coffee-steam", "Coffee steam", "A wisp of vapour rises above the cup."],
  ["keyboard", "Keyboard", "The keys form regular rows."],
  ["lamp", "Lamp", "The bulb casts a steady pool of light."],
] as const;

interface Actions {
  inspect(tag: string): void;
  pin(): void;
  linkRecord(): void;
  openStation(tag: string): void;
}

export function mountFieldNotebook(parent: HTMLElement, date: string, actions: Actions) {
  const panel = document.createElement("details");
  panel.className = "bd-field-notebook";
  panel.innerHTML = `
    <summary>Inspect desk</summary>
    <div class="bd-field-body">
      <p class="bd-case-stamp"></p>
      <label>Desk prop <select><option value="">Choose a prop</option></select></label>
      <p class="bd-field-observation" aria-live="polite"></p>
      <button type="button" data-pin hidden>Pin observation</button>
      <details data-archive><summary>Search envelope records</summary>
        <p>Which record would help explain the detail you pinned?</p>
        <div data-sources></div><p data-feedback role="status"></p>
      </details>
      <p data-proof aria-live="polite"></p>
      <details data-stations><summary>Play a station</summary><div data-launch></div></details>
    </div>`;
  parent.appendChild(panel);
  panel.querySelector(".bd-case-stamp")!.textContent = `Case dated ${date} UTC`;
  const select = panel.querySelector("select")!;
  const pin = panel.querySelector<HTMLButtonElement>("[data-pin]")!;
  const observation = panel.querySelector<HTMLElement>(".bd-field-observation")!;
  const archive = panel.querySelector<HTMLDetailsElement>("[data-archive]")!;
  const sources = panel.querySelector<HTMLElement>("[data-sources]")!;
  const feedback = panel.querySelector<HTMLElement>("[data-feedback]")!;
  const proof = panel.querySelector<HTMLElement>("[data-proof]")!;
  let current: AnomalyDef;
  let notebook: NotebookState = {};

  function button(container: HTMLElement, label: string, action: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", action);
    container.appendChild(b);
  }
  for (const [tag, name] of props) select.add(new Option(name, tag));
  for (const [tag, label] of [
    ["monitor-screen", "Code runner"], ["evidence-envelope", "Word puzzle"],
    ["reagent-tray", "Lane defense"], ["lamp", "Tamper check"],
  ] as const) {
    button(panel.querySelector("[data-launch]")!, label, () => {
      panel.open = false;
      actions.openStation(tag);
    });
  }

  function showObservation(tag: string) {
    const prop = props.find(([id]) => id === tag);
    if (!prop) return;
    select.value = tag;
    const unusual = tag === current.targetTag;
    observation.textContent = unusual ? evidence[current.id].observation : prop[2];
    pin.hidden = !unusual || Boolean(notebook.observation);
  }
  select.addEventListener("change", () => {
    if (!select.value) {
      observation.textContent = "";
      pin.hidden = true;
      return;
    }
    showObservation(select.value);
    actions.inspect(select.value);
  });
  pin.addEventListener("click", () => {
    if (select.value !== current.targetTag) return;
    actions.pin();
    if (!archive.hidden) archive.querySelector("summary")?.focus();
  });

  function update(nb: NotebookState) {
    notebook = nb;
    archive.hidden = !nb.observation || Boolean(nb.record);
    pin.hidden = select.value !== current.targetTag || Boolean(nb.observation);
    proof.textContent = clueCount(nb) ? evidence[current.id].record : (nb.observation ? "Observation pinned." : "");
  }

  function reset(def: AnomalyDef, seed: number) {
    current = def;
    select.value = "";
    observation.textContent = "";
    panel.open = archive.open = false;
    panel.querySelector<HTMLDetailsElement>("[data-stations]")!.open = false;
    feedback.textContent = "";
    sources.replaceChildren();
    const dossier = evidence[def.id];
    const tabs = [...dossier.sources];
    const rng = makeSeededRng(seed);
    for (let i = tabs.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [tabs[i], tabs[j]] = [tabs[j]!, tabs[i]!];
    }
    for (const tab of tabs) {
      button(sources, tab, () => {
        if (tab === dossier.sources[0]) {
          actions.linkRecord();
        } else {
          feedback.textContent = `The ${tab.toLowerCase()} has no entry that explains this detail. Try another record.`;
          sources.querySelector("button")?.focus();
        }
      });
    }
    update({});
  }
  return {
    reset, update, showObservation,
    focus() { panel.querySelector("summary")?.focus({ preventScroll: true }); },
    open(tag: string) {
      panel.open = true;
      showObservation(tag);
    },
    openArchive() {
      panel.open = archive.open = true;
      archive.querySelector("summary")?.focus();
    },
  };
}
