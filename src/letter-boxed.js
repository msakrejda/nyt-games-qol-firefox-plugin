// Runs in the page's own JS context (world: MAIN) so it can intercept canvas
// drawing.
//
// The board, letters included, is drawn on a canvas. To rotate it with the
// letters staying upright, letters are diverted from the canvas to an SVG
// overlay. The canvas and overlay rotate together with CSS while each letter
// counter-rotates, and mouse positions are mapped back to the unrotated canvas.
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const CAP_HEIGHT = 0.7; // of the font size, to find a letter's visual center
  const INPUT = "#letter-boxed-word-input";

  let degrees = 0; // only ever increases, so the animation is always clockwise
  let overlay = null;
  let overlayCanvas = null;
  const letters = new Map();

  const boardCanvas = () => document.querySelector(".lb-square-container > canvas");
  const isVisible = (el) => Boolean(el?.getClientRects().length);

  function overlayFor(canvas) {
    if (overlayCanvas !== canvas || !overlay.isConnected) {
      overlay?.remove();
      letters.clear();
      overlay = document.createElementNS(SVG_NS, "svg");
      overlay.setAttribute("class", "nytp-letters");
      overlay.setAttribute("aria-hidden", "true");
      canvas.parentElement.append(overlay);
      overlayCanvas = canvas;
    }
    Object.assign(overlay.style, {
      left: `${canvas.offsetLeft}px`,
      top: `${canvas.offsetTop}px`,
      width: `${canvas.offsetWidth}px`,
      height: `${canvas.offsetHeight}px`,
    });
    return overlay;
  }

  function applyRotation() {
    const canvas = boardCanvas();
    if (canvas) canvas.style.transform = `rotate(${degrees}deg)`;
    if (overlay) overlay.style.transform = `rotate(${degrees}deg)`;
    for (const text of letters.values()) text.style.transform = `rotate(${-degrees}deg)`;
  }

  function drawLetter(ctx, letter, x, y) {
    const svg = overlayFor(ctx.canvas);
    let text = letters.get(letter);
    if (!text) {
      text = document.createElementNS(SVG_NS, "text");
      text.textContent = letter;
      text.setAttribute("text-anchor", "middle");
      letters.set(letter, text);
      svg.append(text);
    }
    text.setAttribute("x", x);
    text.setAttribute("y", y);
    text.style.font = ctx.font;
    text.style.fill = ctx.fillStyle;
    const fontSize = parseFloat(ctx.font.match(/([\d.]+)px/)?.[1] ?? 0);
    text.style.transformOrigin = `${x}px ${y - (fontSize * CAP_HEIGHT) / 2}px`;
    applyRotation();
  }

  const { fillText } = CanvasRenderingContext2D.prototype;
  CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
    if (this.canvas.parentElement?.matches?.(".lb-square-container")) {
      drawLetter(this, text, x, y);
    } else {
      fillText.call(this, text, x, y, ...rest);
    }
  };

  // --- Mouse ---

  function remapMouse(event) {
    const canvas = event.target;
    const turns = (degrees / 90) % 4;
    if (!event.isTrusted || !turns || canvas !== boardCanvas()) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    const rect = canvas.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    for (let i = 0; i < turns; i++) [dx, dy] = [dy, -dx]; // counterclockwise
    canvas.dispatchEvent(
      new MouseEvent(event.type, {
        bubbles: true,
        cancelable: true,
        view: window,
        button: event.button,
        buttons: event.buttons,
        clientX: centerX + dx,
        clientY: centerY + dy,
      }),
    );
  }
  for (const type of ["mousedown", "mousemove", "mouseup"]) {
    addEventListener(type, remapMouse, true);
  }

  // --- Keyboard ---

  // Closed dialogs stay in the page with visibility: hidden.
  const dialogOpen = () =>
    [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].some((dialog) =>
      dialog.checkVisibility({ visibilityProperty: true }),
    );

  addEventListener(
    "keydown",
    (event) => {
      if (!event.isTrusted || event.ctrlKey || event.altKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : document.body;

      if (event.key === " ") {
        if (target.closest("button, a, input, select, textarea")) return;
        if (!isVisible(boardCanvas()) || dialogOpen()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        degrees += 90;
        applyRotation();
        return;
      }

      // The game handles keys both on this input and on the window, so with the
      // input focused Backspace would delete two letters. Send such keys to the
      // body instead, where only the window handler sees them.
      if (target.closest(INPUT) && /^([a-z]|Backspace|Enter)$/i.test(event.key)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: event.key,
            code: event.code,
            shiftKey: event.shiftKey,
            repeat: event.repeat,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    },
    true,
  );

  // --- Focus ---

  const focusInput = () => document.querySelector(INPUT)?.focus({ preventScroll: true });

  // The game ignores typing while a button has focus, so give focus back after
  // mouse clicks on the board's buttons (event.detail is 0 for keyboard clicks).
  addEventListener("click", (event) => {
    if (event.detail > 0 && event.target.closest?.(".lb-button-container")) {
      setTimeout(() => dialogOpen() || focusInput());
    }
  });

  let inputWasReady = false;
  function focusWhenReady() {
    const ready = isVisible(document.querySelector(INPUT)) && !dialogOpen();
    if (ready && !inputWasReady) focusInput();
    inputWasReady = ready;
  }
  // Dialogs may fade out after their last DOM change.
  document.addEventListener("transitionend", focusWhenReady);
  new MutationObserver(focusWhenReady).observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
  });
})();
