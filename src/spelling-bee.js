(() => {
  "use strict";

  const GENIUS_DISMISS_MS = 2000;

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
    // With no such word yet, go to where it would be.
    const item = items.find((li) => wordOf(li) >= prefix) ?? items.at(-1);
    const offset = item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTo({ top: list.scrollTop + offset, behavior: "smooth" });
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
