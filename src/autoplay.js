// Presses Play on the splash screen, once per page load.
(() => {
  "use strict";

  const RETRY_MS = 400;
  const GIVE_UP_MS = 20000;

  // Exact labels, to leave alone "View Results", "Admire puzzle", and so on.
  const LABELS = new Set(["play", "continue", "resume"]);

  function playButton() {
    return [...document.querySelectorAll("button")].find(
      (button) =>
        LABELS.has(button.textContent.trim().toLowerCase()) &&
        button.getClientRects().length &&
        button.closest('.pz-moment, [class*="_momentContainer_"]') &&
        !button.closest(".pause-modal"),
    );
  }

  // Clicks before the page's scripts are ready do nothing, so keep trying until
  // the splash screen goes away. After that, never click again: pausing shows a
  // similar button.
  const start = performance.now();
  let clicked = false;
  const timer = setInterval(() => {
    const button = playButton();
    if ((clicked && !button) || performance.now() - start > GIVE_UP_MS) {
      clearInterval(timer);
    } else if (button) {
      clicked = true;
      button.click();
    }
  }, RETRY_MS);
})();
