/**
 * Counts down inside `box` and then calls `go`. Any sign that the visitor is using the page (the stay button, a key
 * press or a tap elsewhere) cancels it.
 */
export function startRedirectCountdown(box: HTMLElement, go: () => void, seconds = 15): void {
  const label = box.querySelector('[data-seconds]');
  let left = seconds;
  const stop = () => {
    clearInterval(timer);
    box.hidden = true;
    for (const type of ['pointerdown', 'keydown']) document.removeEventListener(type, stop);
  };
  const timer = setInterval(() => {
    left -= 1;
    if (label) label.textContent = String(left);
    if (left > 0) return;
    stop();
    go();
  }, 1000);
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, stop);
  if (label) label.textContent = String(left);
  box.hidden = false;
}
