# NYT Puzzles UI

Firefox extension with usability tweaks for New York Times puzzles, aimed at a
maximized window on a 1080p display. Requires Firefox 140+.

- **All puzzles**: the splash screen, then the board, is scrolled into view, and
  kept there when ads shift the page. Scrolling the page yourself turns this off
  until the next board, splash screen, or window resize. Play is pressed for
  you, once per page load. The mouse cursor hides after 3 seconds.
- **Spelling Bee**: the word list scrolls vertically and jumps to the first two
  letters typed, highlighting words that match. The list is wider, with four
  columns read top to bottom, and the honeycomb is larger. The Genius overlay closes after 2 seconds.
  Once a day, if you played yesterday's puzzle without reaching Queen Bee, its
  answers open first. This doesn't mark that puzzle as revealed on your account.
  The answers use the full width, so they rarely need scrolling.
- **Connections**: arrow keys move between cards, Space selects, Enter submits.
- **Strands**: larger grid, sitting just above the bottom of the viewport so that
  the word being entered (or just found) shows above it.
- **Letter Boxed**: the input is focused by default. Space rotates the square 90°
  clockwise. The toolbar with yesterday's answers is pinned to the top right
  corner of the screen.
- **Crossword**: the grid fills the window height, with larger clue text. The bottom of the grid sits just above the bottom of the
  viewport, and the clue lists end level with it.

## Install

To try it: open `about:debugging#/runtime/this-firefox`, choose **Load Temporary
Add-on**, and pick `manifest.json`. It is removed when Firefox restarts.

To keep it, release Firefox needs a signed build. With API keys from
addons.mozilla.org: `npx web-ext sign --channel=unlisted`, then open the
resulting `.xpi`.

## Layout

- `src/view.{js,css}`: scrolling, board sizes, cursor hiding, for all puzzles
- `src/autoplay.js`: presses Play
- `src/connections.{js,css}`: keyboard control
- `src/spelling-bee.{js,css}`
- `src/spelling-bee-yesterday.js`: opens yesterday's answers; runs in the page
  context to read the game's state
- `src/letter-boxed.{js,css}`: runs in the page context to intercept canvas drawing

The selectors depend on NYT's markup, so a site redesign can break them.
