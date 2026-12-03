# Shreyas Atre

I am a software programmer who likes solving puzzles and problems.

## How this site works

It's plain HTML, CSS and JavaScript served by GitHub Pages; there is no build step.

- `index.html` is the only page. `scripts/scripts.js` reads `writings/index.json` and draws the
  home page (calendar, stats, latest essay), the sidebar, the archive and each essay in place.
  Addresses: `/` (home), `/?post=<slug>` (one essay), `/?view=archive` (all writings).
- `writings/` holds one Markdown file per essay plus `index.json`. Both are written by the
  "Publish writings" workflow in the Obsidian vault repo, which copies every note in
  `10 Musings/12 Writings` marked `publish: true` — so don't edit this folder by hand.
- Essays are rendered in the browser with [marked](https://github.com/markedjs/marked)
  (`scripts/marked.umd.js`, MIT licence).
- Dark mode is the default; a reader's light/dark choice is remembered in their browser.
- Streaks count days written and forgive one missed day; two missed days in a row end a streak
  (`GRACE_DAYS` in `scripts/scripts.js`).

To preview locally, run `python3 -m http.server` in this folder and open http://localhost:8000.
