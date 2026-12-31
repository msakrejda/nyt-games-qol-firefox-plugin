(() => {
  "use strict";

  const GENIUS_DISMISS_MS = 2000;

  // --- Lay the word list out in columns ---

  // Fill each column before starting the next. Once the columns are full, make
  // them all longer, so that the list scrolls vertically.
  function layOutColumns() {
    const list = document.querySelector(".sb-wordlist-pag");
    const words = list?.querySelector(".sb-wordlist-items-pag");
    const first = words?.firstElementChild;
    if (!first?.offsetHeight) return;
    const style = getComputedStyle(words);
    const { marginTop, marginBottom } = getComputedStyle(first);
    const rowHeight =
      first.getBoundingClientRect().height + parseFloat(marginTop) + parseFloat(marginBottom);
    const height =
      list.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const columns = Number(style.getPropertyValue("--nytp-columns")) || 3;
    const rows = Math.max(
      1,
      Math.floor(height / rowHeight),
      Math.ceil(words.children.length / columns),
    );
    if (words.style.getPropertyValue("--nytp-rows") !== String(rows)) {
      words.style.setProperty("--nytp-rows", rows);
    }
  }

  addEventListener("resize", () => requestAnimationFrame(layOutColumns));

  // --- Scroll the word list to the first two letters typed ---

  let lastPrefix = "";

  function typedLetters() {
    const input = document.querySelector(".sb-hive-input > .sb-hive-input-content");
    if (!input || input.querySelector(".sb-hive-input-placeholder")) return "";
    return input.textContent.trim().toLowerCase();
  }

  const listItems = () => [...document.querySelectorAll(".sb-wordlist-items-pag > li")];
  const wordOf = (li) => (li.querySelector(".sb-anagram") ?? li).textContent.trim().toLowerCase();

  function scrollToPrefix() {
    const prefix = typedLetters().slice(0, 2);
    // Keep the position when the input is cleared or the same start is retyped.
    if (prefix.length < 2 || prefix === lastPrefix) return;
    const list = document.querySelector(".sb-wordlist-pag");
    if (!list) return;
    lastPrefix = prefix;

    const items = listItems();
    if (!items.length) return;
    let matches = items.filter((li) => wordOf(li).startsWith(prefix));
    // With no such word yet, go to where it would be.
    if (!matches.length) matches = [items.find((li) => wordOf(li) >= prefix) ?? items.at(-1)];

    // Matches can continue at the top of the next column, so scroll only as far
    // as needed to show them all, or to the first if they don't all fit.
    const view = list.getBoundingClientRect();
    const rects = matches.map((li) => li.getBoundingClientRect());
    const top = Math.min(...rects.map((r) => r.top)) - view.top;
    const bottom = Math.max(...rects.map((r) => r.bottom)) - view.top;
    let offset = 0;
    if (bottom - top > list.clientHeight) offset = rects[0].top - view.top;
    else if (top < 0) offset = top;
    else if (bottom > list.clientHeight) offset = bottom - list.clientHeight;
    if (offset) list.scrollTo({ top: list.scrollTop + offset, behavior: "smooth" });
  }

  // --- Highlight words matching what's typed ---

  function highlightMatches() {
    const typed = typedLetters();
    for (const li of listItems()) {
      const word = wordOf(li);
      li.classList.toggle("nytp-match", typed.length >= 2 && word.startsWith(typed));
      li.classList.toggle("nytp-found", typed.length >= 2 && word === typed);
    }
  }

  // --- Dismiss the Genius overlay ---

  let geniusTimer = null;

  // Matches only the overlay for reaching Genius during play: Queen Bee has a
  // different title, and a revealed puzzle a different close button.
  function geniusCloseButton() {
    for (const button of document.querySelectorAll(".pz-moment__close_text")) {
      const title = button.closest(".pz-moment__container")?.querySelector(".pz-moment__title");
      if (
        button.getClientRects().length &&
        title?.textContent.trim() === "Genius" &&
        /keep playing/i.test(button.textContent)
      ) {
        return button;
      }
    }
    return null;
  }

  function watchGenius() {
    const visible = geniusCloseButton() !== null;
    if (visible && geniusTimer === null) {
      geniusTimer = setTimeout(() => geniusCloseButton()?.click(), GENIUS_DISMISS_MS);
    } else if (!visible && geniusTimer !== null) {
      clearTimeout(geniusTimer);
      geniusTimer = null;
    }
  }

  function update() {
    layOutColumns();
    scrollToPrefix();
    highlightMatches();
    watchGenius();
  }

  new MutationObserver(update).observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["class"],
  });
  update();
})();
