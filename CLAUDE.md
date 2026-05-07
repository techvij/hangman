# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Word Safari** — a kids-friendly word-guessing game with Asian-themed vocabulary. Pure HTML/CSS/vanilla JS — no build step, no framework, no npm dependencies. All four content files load straight from disk.

## Running the game

```powershell
python -m http.server 8765
```

Then open <http://localhost:8765>. Required because some in-IDE preview panels and a few browsers do not reliably resolve sibling assets (`styles.css`, `app.js`, `data/words.js`, `images/manifest.js`) from a `file://` URL — opening `index.html` directly often shows an unstyled page.

The `.claude/launch.json` already wires this up for the `mcp__Claude_Preview__preview_start` tool (server name: `hangman`).

## Architecture

### Script load order is load-bearing

`index.html` loads three plain `<script>` tags in order:

1. `images/manifest.js` → defines `const LOCAL_IMAGES`
2. `data/words.js` → defines `const WORDS`
3. `app.js` → reads both globals

These are *not* ES modules — they share a script-scope global namespace. If you reorder them or convert to `type="module"`, lookups in `app.js` will break.

### Single global `state` object

`app.js` holds one mutable `state` object that tracks `phase` (menu / playing / won / lost), the current `word`, `revealed` index set, `correct`/`wrong` letter sets, `chancesLeft`, session `score`, and the current `wikiTitle`. Render functions read directly from `state` — there's no diffing or framework. Any change goes `state mutate → render()`.

### Difficulty filtering treats multi-word entries as one word

Several entries contain spaces (`Pad Thai`, `Snow Leopard`, `Tom Yum Soup`). `letterCount()` strips non-alphabetic characters before bucketing, and `pickWord()` filters by *letter count*, not character count. Spaces in `state.word` are pre-revealed in `renderWord()` and skipped by the win check. When adding new multi-word entries to `data/words.js`, the slug for the image folder is `lowercase, non-alphanumeric → '-'` (e.g. `Phnom Penh` → `phnom-penh`).

### Image resolution: local manifest → Wikipedia → emoji

`resolveImage()` in `app.js` is the only place the trivia card image is decided, and it walks three tiers:

1. `LOCAL_IMAGES['<category>/<slug>']` from `images/manifest.js`. If the array has filenames, picks one randomly and probes that the file actually exists at `images/<category>/<slug>/<file>` via an `Image()` onload/onerror.
2. Wikipedia REST summary API: `https://en.wikipedia.org/api/rest_v1/page/summary/<title>`. Cached per-word in `wikiCache`.
3. Emoji fallback (the `emoji` field on the word entry) — shown immediately as a placeholder while the async resolution is in flight.

The `wiki` field on word entries in `data/words.js` is an **override for ambiguous titles** (e.g. `Panda` → `Giant_panda`, `Cobra` → `Indian_cobra`, `Dimsum` → `Dim_sum`). Without these the bare word often hits a Wikipedia disambiguation page that returns no thumbnail. Add a `wiki` override whenever you add a word whose article doesn't match the displayed name.

The `images/<category>/<slug>/` folders are pre-created (66 of them) — to enable a local image, drop the file in and add the filename to `LOCAL_IMAGES` in `images/manifest.js`.

### Mascot variants share fixed face geometry

Three `<g class="mascot-body" data-mascot="...">` groups (panda, red-panda, tiger) live inside the same `<svg>`. CSS shows only the one with `.active`. The mouth, nose, and tear paths sit *outside* these groups at fixed coordinates so they line up across all variants — if you add a new mascot, keep eye centers at `(76,100)` / `(124,100)`, nose at `(100,124)`, and the face roughly at `(100,105)` with `~62` radius. `pickMascot()` tracks `lastMascot` to prevent immediate repeats.

### Sadness is a normalized ratio, not raw wrong-count

`renderMascot()` computes `sadness = wrongCount / maxChances` and uses fixed thresholds (`0.34` / `0.67` for mouth, `0.5` / `0.75` / `0.95` for the three tears). This means the mascot reaches the same sad state at the same proportional point regardless of difficulty (8 / 7 / 6 chances). `prevMouth` is reset in `startRound()` so the mouth-pulse animation re-fires on the first state change of the new round.

### Sound is synthesized, never preloaded

`playTone()` builds an `OscillatorNode` + `GainNode` with envelope on the fly. There are no audio files. `audioCtx` is created lazily inside `ensureAudio()` because browser autoplay policy blocks `AudioContext` creation outside a user gesture — every call site is reachable only from a click, so this is safe. Mute state lives in `localStorage` under key `hangman-muted`.

### CSS animation layering

`#mascot` (outer wrapper) hosts transient one-shot animations (`.shaking`, `.happy`). `#mascot-bob` (inner div) hosts the continuous `floatBob`. The SVG itself has no animation. Don't put transient animations on `#mascot-bob` — they'll fight the infinite bob.

## Adding content

- **New word** → add `{ word, emoji, fact, wiki? }` to the right category in `data/words.js`. Validate that each `(category × difficulty)` bucket still has at least one word (easy 3–5 letters, medium 6–8, hard 9+).
- **New local image** → drop the file under `images/<category>/<word-slug>/` (folders already exist) and append the filename to that key's array in `images/manifest.js`.
- **New mascot** → add a `<g class="mascot-body" data-mascot="<name>">…</g>` to `index.html`, follow the geometry constraints above, and add the name to the `MASCOTS` array in `app.js`.
