import { Action, type ActionName } from "../input/actions";

export function mountRunnerControls(parent: HTMLElement, press: (action: ActionName) => void) {
  const bar = document.createElement("div");
  bar.className = "bd-run-controls";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Runner controls");
  bar.innerHTML = '<button type="button">Jump</button><button type="button">Hold boost</button><button type="button">Retry</button><button type="button">Exit run</button>';
  const [jump, boost, retry, exit] = bar.querySelectorAll("button");
  let boosting = false;
  jump!.onclick = () => press(Action.RunnerJump);
  retry!.onclick = () => press(Action.RunnerRetry);
  exit!.onclick = () => press(Action.MenuBack);
  boost!.onpointerdown = (event) => {
    boost!.setPointerCapture(event.pointerId);
    boosting = true;
  };
  boost!.onlostpointercapture = () => { boosting = false; };
  parent.appendChild(bar);
  return { get boosting() { return boosting; }, dispose: () => bar.remove() };
}
