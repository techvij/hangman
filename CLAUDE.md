# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository, and serves as a comprehensive project snapshot.

## Project

**Word Safari 🌏** — a kids-friendly word-guessing game for ages 6–12, themed entirely around Asia (cities, sports, animals, foods). Pure HTML/CSS/vanilla JS — no build step, no framework, no npm dependencies. All content files load straight from disk.

- **Live URL:** <https://techvij.github.io/hangman/>
- **Repo:** <https://github.com/techvij/hangman> (public, MIT licensed)
- **Default branch:** `main`

## Running locally

```sh
python -m http.server 8765
```

Then open <http://localhost:8765>. The `.claude/launch.json` is wired up so the `mcp__Claude_Preview__preview_start` tool spins this up automatically with server name `hangman`.

Why a server vs. opening `index.html` directly? Most browsers load sibling assets fine from `file://`, but some IDE preview panels can't. Python's stdlib server is the most portable workaround.

## Architecture

### Script load order is load-bearing

`index.html` loads three plain `<script>` tags in order, sharing a global script-scope namespace (NOT ES modules):

1. `images/manifest.js` → defines `const LOCAL_IMAGES`
2. `data/words.js` → defines `const WORDS`
3. `app.js` → reads both globals

Reordering them or converting to `type="module"` will break lookups in `app.js`.

### Single global `state` object

All game state lives in one mutable object in `app.js`: `phase`, current `word`, `revealed` index Set, `correct`/`wrong` letter Sets, `chancesLeft`/`maxChances`, session `score`, `category`, `wikiTitle`, `emoji`, and `recent` (last 5 picked words to avoid repeats). Render functions read `state` directly — no diffing, no framework. Mutate, then call `render()`.

### Three screens (`menu`, `game`, end overlay)

CSS `.screen.active` controls visibility; JS swaps the class. The end overlay is a fixed-position div over the game screen.

### Difficulty filtering treats multi-word entries as one word

Several entries contain spaces (`Pad Thai`, `Snow Leopard`, `Tom Yum Soup`). `letterCount()` strips non-alphabetic before bucketing into easy (3–5) / medium (6–8) / hard (9+). Spaces in `state.word` are pre-revealed in `renderWord()` and skipped by the win check. **Slug rule** for image folders: lowercase, non-alphanumeric → `-` (e.g. `Phnom Penh` → `phnom-penh`).

### Image resolution: local manifest → Wikipedia → emoji

`resolveImage()` returns `{url, source, attributionUrl}`:

1. **Local**: `LOCAL_IMAGES['<category>/<slug>']` from `images/manifest.js` — randomly picks one, probes existence via `Image()` onload/onerror, returns `{url, source: 'local'}`.
2. **Wikipedia**: REST summary API at `https://en.wikipedia.org/api/rest_v1/page/summary/<title>`. Cached per word in `wikiCache`. Returns `{url, source: 'wiki', attributionUrl}` where `attributionUrl` points back to `https://en.wikipedia.org/wiki/<title>`.
3. **null**: `{url: null, source: null}` — caller keeps the emoji placeholder.

The trivia card uses `source === 'wiki'` to show a small "Photo: Wikipedia ↗" credit link below the picture, satisfying CC-BY-SA attribution. Hidden for local images and emoji placeholders.

The `wiki` field on word entries in `data/words.js` is an **override for ambiguous titles** (e.g. `Panda` → `Giant_panda`, `Cobra` → `Indian_cobra`, `Dimsum` → `Dim_sum`). Without these the bare word often hits a Wikipedia disambiguation page that returns no thumbnail. Add a `wiki` override whenever a word's article doesn't match the displayed name.

### Mascot variants share fixed face geometry

Three `<g class="mascot-body" data-mascot="...">` groups (panda, red-panda, tiger) live inside the same `<svg>`. CSS shows only the one with `.active`. The mouth, nose, and tear paths sit *outside* these groups at fixed coords so they line up across all variants:

- Eyes: `(76, 100)` / `(124, 100)`
- Nose: `(100, 124)`
- Face: roughly `(100, 105)` with `~62` radius

`pickMascot()` tracks `lastMascot` to prevent immediate repeats.

### Sadness is a normalized ratio, not raw wrong-count

`renderMascot()` computes `sadness = wrongCount / maxChances` and uses fixed thresholds:

- Mouth states: `< 0.34` smile, `< 0.67` neutral, else frown
- Tears: appear at `0.5` / `0.75` / `0.95`

Result: same proportional sad-state regardless of difficulty (8 / 7 / 6 chances). `prevMouth` is reset in `startRound()` so the mouth-pulse animation re-fires on the first state change of the new round.

### Category badge during gameplay

A small pill ("🐼 Animals", "🍜 Foods", etc.) sits between the game header and the mascot, driven by the `CATEGORY_DISPLAY` map in `app.js` and updated in `startRound()` via `updateCategoryBanner()`. Helps kids remember which category they're guessing without flipping back to the menu.

### Sound is synthesized, never preloaded

`playTone()` builds an `OscillatorNode` + `GainNode` envelope on the fly. There are no audio files. `audioCtx` is created lazily inside `ensureAudio()` — browser autoplay policy blocks `AudioContext` outside a user gesture, and every call site is downstream of a click, so this is safe.

Functions: `playCorrect()` (cheerful chime), `playWrong()` (gentle boop), `playWin()` (ascending arpeggio), `playLose()` (descending phrase). Mute state in `localStorage` under key `hangman-muted`. Floating top-right mute button toggles `🔊` / `🔇`.

### CSS animation layering

- `#mascot` (outer wrapper) → transient one-shot animations (`.shaking`, `.happy`)
- `#mascot-bob` (inner div) → continuous `floatBob`
- The SVG itself → no animation

Don't put transient animations on `#mascot-bob` — they'll fight the infinite bob.

## Decisions made along the way

- **Single self-contained `index.html` → split** — started as one file; split into `index.html` + `styles.css` + `app.js` + `data/words.js` + `images/manifest.js` once content needed to be editable without touching code. Still no build step, no module bundler.
- **Renamed "Asian Hangman" → "Word Safari 🌏"** — friendlier tone for kids; "hangman" carries dark imagery even with a panda replacement.
- **Cartoon panda (and friends) instead of gallows** — explicit kid-friendly choice from day one.
- **Three mascot variants picked at random** — visual variety; they share face geometry so the existing animations work for all of them.
- **Web Audio synthesis over MP3 files** — zero asset bytes, no licensing concerns, instant playback, fully customizable.
- **Wikipedia REST summary API for runtime images** — real photos with no asset bloat. Tradeoff: requires internet, images aren't pre-vetted (acceptable for our specific kid-friendly word list).
- **Hybrid image resolution (local → Wikipedia → emoji)** — lets the user drop in curated photos for specific words without rewriting code; everything else stays on the Wikipedia fallback.
- **`.gitkeep` files in all 66 word folders** — preserves drop-zones on GitHub so anyone cloning has obvious places to add images.
- **MIT license** — casual sharing; allows reuse and modification.
- **GitHub Pages deployment** — free static hosting, automatic rebuild on push to `main`.
- **Wikipedia attribution credit on trivia card** — added to satisfy CC-BY-SA when displaying Wikipedia photos.

## Project state

### Done

- Core game loop (4 categories × 3 difficulties)
- 65 words with kid-friendly facts and emoji
- Animated mascot: mouth morph, tears, floating bob, happy hop, wrong-guess shake
- 3 mascot variants picked at random per round
- Hint button (-1 chance, auto-disables at 1 chance left)
- Animated SVG hearts (beat + break with particle burst)
- Confetti shower on win
- Synthesized sound effects + mute toggle (persisted)
- Category badge during gameplay
- Trivia card: picture (local → Wikipedia → emoji), kid-friendly fact, Wikipedia attribution link
- Reset score button on menu
- Mobile-responsive layout (44px tap targets, single-column)
- Live deployed at <https://techvij.github.io/hangman/>
- MIT license + Wikipedia attribution credit
- Pre-created `images/<category>/<slug>/` folders + `.gitkeep` placeholders
- README + CLAUDE.md

### Known gaps / open items

- **Cross-browser tested only in Chrome** (via Claude Code preview). Should spot-check Safari, Firefox, Edge before wider sharing.
- **Mobile testing was devtools-emulated only.** Real iOS/Android device testing recommended.
- **Wikipedia images aren't pre-vetted.** For the current word list (panda, sushi, Tokyo, etc.) the results are very kid-safe, but Wikipedia could swap a thumbnail to anything. Mitigation: drop curated photos into `images/<category>/<slug>/` for sensitive words.
- **Accessibility could be improved.** aria-labels exist on the mascot and mute button; full screen-reader announcements for state changes (chance lost, win/lose, hint used) haven't been added.
- **No analytics or telemetry.** If a play-count is ever wanted, GoatCounter or Plausible work without cookies.
- **Email visibility:** `vijethhegde056@gmail.com` is in the public commit history (set as per-repo email; global config still uses the Accenture address). To use GitHub's anonymous noreply for *future* commits, enable Settings → Emails → "Keep my email addresses private" on github.com and set `git config user.email "<id>+techvij@users.noreply.github.com"` in this repo. Existing commits would need history rewriting.
- **Local image folders are empty.** All trivia photos currently come from Wikipedia. Drop files in + edit `LOCAL_IMAGES` in `images/manifest.js` to upgrade specific words.

## Adding content

### New word

In `data/words.js`, append to the right category:

```js
{ word: 'Bao', emoji: '🥟', fact: 'Bao are fluffy steamed buns from China!' }
```

If the bare word leads to a Wikipedia disambiguation page, add a `wiki` override:

```js
{ word: 'Panda', emoji: '🐼', wiki: 'Giant_panda', fact: '…' }
```

Validate that each `(category × difficulty)` bucket still has at least one word. Letter-count buckets: easy 3–5, medium 6–8, hard 9+.

### New local photo

Drop the file under `images/<category>/<word-slug>/` (folders are pre-created — see slug rule), then append the filename to that key's array in `images/manifest.js`:

```js
const LOCAL_IMAGES = {
  'animals/panda': ['baby.jpg', 'eating-bamboo.jpg']
};
```

Multiple filenames are picked at random per round.

### New mascot

Add a `<g class="mascot-body" data-mascot="<name>">…</g>` to `index.html` following the geometry constraints above, and add the name to the `MASCOTS` array in `app.js`.

## Git + deployment context

- **Default branch:** `main` (renamed from `master` after initial push; `gh repo edit --default-branch main` and `git push origin --delete master` completed the move).
- **Per-repo identity:** `vijethhegde056@gmail.com` (global config is `vijeth.naravi.hegde@accenture.com` — left untouched). Set with `git config user.email "..."` (no `--global`). Future commits in this repo will use the personal email automatically.
- **`gh` CLI 2.92.0** installed at `C:\Program Files\GitHub CLI\`. Authenticated as `techvij`. `gh auth setup-git` is wired so plain `git push` works without re-prompting (uses `!gh auth git-credential` helper for github.com). New PowerShell sessions may need `$env:PATH = "C:\Program Files\GitHub CLI;$env:PATH"` until the registry PATH update propagates.
- **Multi-line commit messages on Windows PowerShell:** the `@'...'@` here-string syntax parses unreliably when it contains quotes or apostrophes. Workaround used: write the message to `.git/COMMIT_MSG.tmp`, then `git commit -F .git/COMMIT_MSG.tmp` and `Remove-Item` the file.
- **GitHub Pages:** enabled via `gh api -X POST repos/techvij/hangman/pages -f "source[branch]=main" -f "source[path]=/"`. Each push to `main` triggers a rebuild (~30s). HTTPS enforced. First build was confirmed live with a HEAD request returning 200 OK.
- **`.gitignore` excludes:** `.claude/settings.local.json` (per-user permission grants), OS cruft (`Thumbs.db`, `.DS_Store`), editor caches (`.vscode/`, `.idea/`), swap files. `.claude/launch.json` *is* committed because it's shared dev configuration.
