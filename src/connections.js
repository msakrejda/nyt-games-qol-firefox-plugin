// Keyboard control: arrow keys move between cards, Space selects, Enter submits.
//
// Cards are checkboxes, so the "cursor" is just keyboard focus.
(() => {
  "use strict";

  const COLUMNS = 4;
  const MOVES = {
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
  };

  // Remembered because focus is lost when cards are solved or disabled.
  let position = null;

  const isVisible = (el) => el.getClientRects().length > 0;
  const cards = () =>
    [...document.querySelectorAll('input[data-testid="card-input"]')].filter((input) =>
      isVisible(input.closest("label") ?? input),
    );
  // Closed dialogs stay in the page with visibility: hidden.
  const dialogOpen = () =>
    [...document.querySelectorAll('[aria-modal="true"]')].some((dialog) =>
      dialog.checkVisibility({ visibilityProperty: true }),
    );

  function move([rowStep, columnStep], inputs) {
    if (position === null) {
      position = 0;
    } else {
      const rows = Math.ceil(inputs.length / COLUMNS);
      const current = Math.min(position, inputs.length - 1);
      const row = (Math.floor(current / COLUMNS) + rowStep + rows) % rows;
      const column = ((current % COLUMNS) + columnStep + COLUMNS) % COLUMNS;
      position = Math.min(row * COLUMNS + column, inputs.length - 1);
    }
    inputs[position].focus({ preventScroll: true, focusVisible: true });
  }

  addEventListener(
    "keydown",
    (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      const inputs = cards();
      if (!inputs.length || dialogOpen()) return;

      const focused = document.activeElement;
      const onCard = inputs.indexOf(focused);
      if (onCard >= 0) position = onCard;
      // Leave Space and Enter alone on buttons and links.
      const onControl = onCard < 0 && focused?.closest("button, a, input, select, textarea");

      if (event.key in MOVES) {
        event.preventDefault();
        move(MOVES[event.key], inputs);
      } else if (event.key === " " && onCard < 0 && !onControl) {
        // On a focused card the browser already toggles the checkbox.
        event.preventDefault();
        if (position === null || event.repeat) return;
        const input = inputs[Math.min(position, inputs.length - 1)];
        input.focus({ preventScroll: true, focusVisible: true });
        input.click();
      } else if (event.key === "Enter" && !onControl) {
        event.preventDefault();
        if (!event.repeat) document.querySelector('button[data-testid="submit-btn"]')?.click();
      }
    },
    true,
  );
})();
