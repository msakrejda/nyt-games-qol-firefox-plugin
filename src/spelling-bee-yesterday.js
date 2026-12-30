// After Play, opens yesterday's answers if yesterday's puzzle was played but
// not finished (Queen Bee). Shown once per day.
//
// Runs in the page's own context, to read the game's Redux store.
(() => {
  "use strict";

  const POLL_MS = 250;
  const GIVE_UP_MS = 10000; // after the game appears
  const SHOWN_KEY = "nytp-yesterday-shown";

  // The store is a prop of a component near the top of the React tree.
  function findStore() {
    const root = document.querySelector("#pz-game-root");
    const key = root && Object.keys(root).find((k) => k.startsWith("__reactContainer$"));
    const pending = key ? [root[key].stateNode?.current ?? root[key]] : [];
    for (let i = 0; pending.length && i < 5000; i++) {
      const fiber = pending.pop();
      if (!fiber) continue;
      const props = fiber.memoizedProps;
      const store = props?.store ?? props?.value?.store;
      if (store?.getState && store.dispatch) return store;
      pending.push(fiber.sibling, fiber.child);
    }
    return null;
  }

  // Not the "Play Yesterday's Puzzle" link shown to non-subscribers.
  const answersButton = () => document.querySelector("button.pz-toolbar-button__yesterday");

  let store = null;
  let gameSince = null;
  let typed = false;
  addEventListener("keydown", () => (typed ||= gameSince !== null), true);
  addEventListener("pointerdown", () => (typed ||= gameSince !== null), true);

  // Returns true when there's nothing more to do.
  function check() {
    store ??= findStore();
    const game = store?.getState().game;
    if (!game) return false;
    if (game.isPastPuzzle || !game.yesterday) return true;
    if (game.currentMoment !== "game") return false;

    gameSince ??= performance.now();
    // Don't interrupt a game that's under way.
    if (typed || performance.now() - gameSince > GIVE_UP_MS) return true;

    // null until loaded, and stays that way if yesterday wasn't played.
    const { foundWords, answers, printDate, isRevealed, isPlayingArchive } = game.yesterday;
    if (!foundWords) return false;
    const found = new Set(foundWords);
    if (!found.size || answers.every((word) => found.has(word))) return true;
    if (localStorage.getItem(SHOWN_KEY) === printDate) return true;

    const button = answersButton();
    if (!button || game.modalsByMoment?.game) return false;

    // NYT asks to confirm revealing the answers, which ends that puzzle for
    // good. Skip the question by marking it revealed in this page only: unlike
    // REVEAL_YESTERDAY, this action isn't saved to the account.
    if (!isRevealed) {
      store.dispatch({
        type: "SET_YESTERDAYS_PROGRESS",
        payload: { foundWords, isRevealed: true, isPlayingArchive },
      });
    }
    localStorage.setItem(SHOWN_KEY, printDate);
    button.click();
    return true;
  }

  const timer = setInterval(() => {
    if (check()) clearInterval(timer);
  }, POLL_MS);
})();
