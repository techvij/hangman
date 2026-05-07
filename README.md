# Word Safari 🌏

A friendly, animated word-guessing game for kids aged 6–12, themed entirely around Asia. Built as a single static site with no build step, no framework, and no npm dependencies — works offline by opening one HTML file.

**▶️ Play it live:** <https://techvij.github.io/hangman/>

## Quick start

```sh
python -m http.server 8765
```

Then open <http://localhost:8765>.

> Why a server instead of double-clicking `index.html`? Most browsers can load sibling assets fine from `file://`, but some IDE preview panels can't. The Python server is the most portable way to make sure `styles.css`, `app.js`, `data/words.js`, and `images/manifest.js` all resolve.

## Features

- **Four word categories** — Cities, Sports, Animals, Foods (all Asian-themed, ~65 words total, hardcoded in `data/words.js`)
- **Category badge on the game screen** — kids see at a glance which category they're guessing
- **Three difficulties** — Easy (3–5 letters, 8 chances), Medium (6–8 letters, 7 chances), Hard (9+ letters, 6 chances)
- **Animated SVG mascot** — randomly picks one of three cute animals each round (panda, red panda, tiger), with a continuous floating bob, mouth that morphs through smile → neutral → frown, tears that drop in as you lose chances, a happy hop on correct guesses, and a wobble on wrong ones
- **Synthesized sound effects** — cheerful chime on correct, gentle boop on wrong, plus win/lose jingles. No audio files — all generated via the Web Audio API. Mute toggle persists in `localStorage`
- **Trivia card** — on win/lose, shows a real photo of the word's subject (Tokyo skyline, panda eating bamboo, sushi, etc.) pulled live from Wikipedia, plus a kid-friendly fact
- **Hint button** — reveals one letter at the cost of one chance; auto-disables when you have only one chance left
- **Heart-shaped chances meter** — SVG hearts that beat gently and break with a particle burst when you lose a chance
- **Confetti shower** on every win
- **Keyboard support** — type letters or click the on-screen alphabet
- **Mobile-friendly** — large touch targets, single-column layout, no horizontal scroll

## Tech stack

- **HTML / CSS / vanilla JavaScript** — no framework, no build, no transpiler
- **SVG** for the mascot and hearts (CSS keyframes drive every animation)
- **Web Audio API** for synthesized sound effects (no audio files)
- **Wikipedia REST summary API** for live trivia-card photos (`https://en.wikipedia.org/api/rest_v1/page/summary/<title>`)
- **Python `http.server`** for local development (any static-file server works)

## Project structure

```
hangman/
├── index.html          # markup + SVG mascot variants
├── styles.css          # all styling and animations
├── app.js              # game state, rendering, audio, image resolver
├── data/
│   └── words.js        # WORDS — words, emoji, facts, optional Wikipedia overrides
├── images/
│   ├── manifest.js     # LOCAL_IMAGES — drop in your own photos here
│   └── <category>/<slug>/   # 66 pre-created folders, one per word
└── CLAUDE.md           # architecture notes for AI tooling
```

## Adding content

### Add a new word

In `data/words.js`, append to the right category:

```js
{ word: 'Bao', emoji: '🥟', fact: 'Bao are fluffy steamed buns from China!' }
```

If the bare word leads to a Wikipedia disambiguation page (e.g. *Panda* → could be the animal, the firefox plugin, etc.), add a `wiki` override:

```js
{ word: 'Panda', emoji: '🐼', wiki: 'Giant_panda', fact: '…' }
```

### Add a local photo for a word

The trivia card resolves images in this order: **local file → Wikipedia thumbnail → emoji fallback**.

To use your own photo:

1. Drop it into `images/<category>/<word-slug>/` (folders are pre-created — see slug rule below)
2. Add the filename to that key's array in `images/manifest.js`:

   ```js
   const LOCAL_IMAGES = {
     'animals/panda': ['baby.jpg', 'eating-bamboo.jpg']
   };
   ```

Multiple filenames are picked at random per round.

**Slug rule:** lowercase the word, replace any non-alphanumeric run with `-`. So `Tom Yum Soup` → `tom-yum-soup`, `Phnom Penh` → `phnom-penh`.

### Add another mascot

See `CLAUDE.md` for the SVG geometry constraints (eye / nose / mouth coordinates must line up so the shared face features render correctly across all variants).

## License

[MIT](LICENSE) — free to use, modify, and share.

Trivia-card photographs are loaded at runtime from Wikipedia; each photo is licensed by its respective author under the license shown on its Wikipedia source page (most are Creative Commons Attribution-ShareAlike). The end-of-round card includes a "Photo: Wikipedia ↗" link back to the source article for attribution.
