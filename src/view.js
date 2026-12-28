// Keeps the active puzzle scrolled into view.
//
// The page is aligned when a board (or its splash screen) appears, and again
// whenever the layout shifts, e.g. because an ad loaded above the board. Once
// the user scrolls the page themselves we leave it alone until the next board,
// splash screen, or window resize.
(() => {
  "use strict";

  const BOTTOM_GAP = 8;
  const CURSOR_IDLE_MS = 3000;

  // NYT uses CSS modules, so match on the stable part of generated class names.
  const PUZZLES = [
    {
      path: /^\/puzzles\/spelling-bee/,
      board: [".sb-status-box .sb-progress-box", ".sb-wordlist-box", ".sb-controls"],
    },
    {
      path: /^\/games\/connections/,
      board: ['[class*="Game-module_form__"]', '[class*="Game-module_boardActionGroup__"]'],
    },
    {
      path: /^\/games\/strands/,
      board: ['[class*="styles-module_boardWrapper__"]'],
    },
    {
      path: /^\/puzzles\/letter-boxed/,
      board: [".lb-square-container", ".lb-word-container"],
      // Has the "Yesterday" button, at the right.
      toolbar: '[class*="Game-module_toolbarContainer__"]',
    },
    {
      path: /^\/crosswords\/game\//,
      board: [".xwd__layout_clueBarAndBoard"],
      measure: measureCrossword,
      alignBottom: true,
    },
  ];
  const SPLASH = ['[class*="_momentContainer_"]', ".pz-moment__container"];

  const puzzle = PUZZLES.find((p) => p.path.test(location.pathname));
  if (!puzzle) return;

  function visibleRects(selectors) {
    return selectors
      .flatMap((selector) => [...document.querySelectorAll(selector)])
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0);
  }

  function union(rects) {
    if (!rects.length) return null;
    return {
      top: Math.min(...rects.map((r) => r.top)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  }

  // The board SVG's box can be taller than the grid drawn at its top, so work
  // out where the grid really ends, and make the clue lists end there too.
  function measureCrossword() {
    const svg = document.querySelector("#xwd-board");
    const viewBox = svg?.viewBox.baseVal;
    const box = svg?.getBoundingClientRect();
    if (!box?.height || !viewBox?.height) return null;

    const scale = Math.min(box.width / viewBox.width, box.height / viewBox.height);
    const bottom = box.top + viewBox.height * scale;

    const clues = document.querySelector(".xwd__layout--cluelists");
    const clueRect = clues?.getBoundingClientRect();
    // Small grids (the Mini) would leave the clue lists too short to be useful.
    if (clueRect?.height && bottom - clueRect.top > 400) {
      const maxHeight = `${Math.floor(bottom - clueRect.top)}px`;
      if (clues.style.maxHeight !== maxHeight) clues.style.maxHeight = maxHeight;
    }
    return { top: union(visibleRects(puzzle.board))?.top ?? box.top, bottom };
  }

  function findTarget() {
    const board = puzzle.measure ? puzzle.measure() : union(visibleRects(puzzle.board));
    if (board) return { name: "board", ...board };
    const splash = union(visibleRects(SPLASH));
    return splash && { name: "splash", ...splash };
  }

  function stickyHeaderHeight() {
    const header = document.querySelector(".pz-header");
    if (!header) return 0;
    const { position } = getComputedStyle(header);
    return position === "sticky" || position === "fixed" ? header.offsetHeight : 0;
  }

  // view.css sizes the boards from the space below the header.
  function updateAvailableHeight() {
    const available = innerHeight - stickyHeaderHeight();
    const root = document.documentElement.style;
    root.setProperty("--nytp-available-height", `${available}px`);
    // Strands' board area is 650px tall by default.
    root.setProperty("--nytp-strands-zoom", clamp((available - 2 * BOTTOM_GAP) / 650, 1, 1.6));
    // The Bee's input, honeycomb and buttons take up about 455px.
    root.setProperty("--nytp-bee-zoom", clamp((available - 200) / 455, 1, 1.6));
  }

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  let lastTarget = null;
  let userScrolled = false;
  let lastGesture = -Infinity;
  let scheduled = false;

  function align() {
    scheduled = false;
    updateAvailableHeight();
    const target = findTarget();
    if (!target) return;
    if (target.name !== lastTarget) {
      lastTarget = target.name;
      userScrolled = false;
    }
    if (userScrolled) return;

    const header = stickyHeaderHeight();
    const spare = innerHeight - header - (target.bottom - target.top);
    let delta;
    if (puzzle.alignBottom && target.name === "board") {
      delta = target.bottom - (innerHeight - BOTTOM_GAP);
    } else if (toolbarFits(target, header)) {
      delta = visibleRects([puzzle.toolbar])[0].top - header;
    } else {
      // Center in the space below the header; if it doesn't fit, show the top.
      delta = target.top - header - Math.max(0, spare / 2);
    }
    if (Math.abs(delta) >= 2) scrollBy({ top: delta, behavior: "instant" });
  }

  // Whether the toolbar can go right below the header without cutting off the board.
  function toolbarFits(target, header) {
    if (!puzzle.toolbar || target.name !== "board") return false;
    const toolbar = visibleRects([puzzle.toolbar])[0];
    return !!toolbar && target.bottom - toolbar.top <= innerHeight - header;
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(align);
  }

  // A page scroll right after user input is the user's doing; other scrolls are
  // ours or the browser compensating for a layout shift.
  for (const type of ["wheel", "pointerdown", "touchmove", "keydown"]) {
    addEventListener(type, () => (lastGesture = performance.now()), { capture: true, passive: true });
  }
  let expectedY = null;
  addEventListener("scroll", () => {
    if (scrollY !== expectedY && performance.now() - lastGesture < 500) {
      // Starting a game also involves a click, so only count it on a settled board.
      const before = lastTarget;
      if (findTarget()?.name === before) userScrolled = true;
    }
    expectedY = scrollY;
  });

  addEventListener("resize", () => {
    userScrolled = false;
    schedule();
  });
  new ResizeObserver(schedule).observe(document.body);
  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class"],
  });
  // Splash and board transitions move things without further DOM changes.
  document.addEventListener("transitionend", schedule);
  document.addEventListener("animationend", schedule);
  schedule();

  // --- Hide the mouse cursor when idle ---

  let cursorTimer = null;
  let cursorAt = "";
  addEventListener(
    "mousemove",
    (event) => {
      // Layout changes under a still cursor also fire mousemove.
      const at = `${event.screenX},${event.screenY}`;
      if (at === cursorAt) return;
      cursorAt = at;
      const { classList } = document.documentElement;
      classList.remove("nytp-cursor-idle");
      clearTimeout(cursorTimer);
      cursorTimer = setTimeout(() => classList.add("nytp-cursor-idle"), CURSOR_IDLE_MS);
    },
    { capture: true, passive: true },
  );
})();
