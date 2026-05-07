const DIFFICULTY = {
  easy:   { min: 3, max: 5,        chances: 8 },
  medium: { min: 6, max: 8,        chances: 7 },
  hard:   { min: 9, max: Infinity, chances: 6 }
};

const state = {
  category: null,
  difficulty: null,
  word: '',
  fact: '',
  emoji: '',
  wikiTitle: '',
  revealed: new Set(),
  correct: new Set(),
  wrong: new Set(),
  chancesLeft: 0,
  maxChances: 0,
  score: 0,
  recent: []
};

const localManifestCache = new Map();
const wikiCache = new Map();

const MASCOTS = ['panda', 'red-panda', 'tiger'];
let lastMascot = null;

const CATEGORY_DISPLAY = {
  cities:  { emoji: '🏙️', label: 'Cities' },
  sports:  { emoji: '🥋', label: 'Sports' },
  animals: { emoji: '🐼', label: 'Animals' },
  foods:   { emoji: '🍜', label: 'Foods' }
};

function updateCategoryBanner() {
  const c = CATEGORY_DISPLAY[state.category];
  if (!c) return;
  document.querySelector('#category-banner .category-emoji').textContent = c.emoji;
  document.querySelector('#category-banner .category-label').textContent = c.label;
}

let audioCtx = null;
let muted = false;
try { muted = localStorage.getItem('hangman-muted') === 'true'; } catch (e) {}

function ensureAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch (e) { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function playTone({ freq, freqEnd, type = 'sine', duration = 0.15, gain = 0.15, delay = 0 }) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(freqEnd, start + duration);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function playCorrect() {
  playTone({ freq: 660, duration: 0.10, gain: 0.16 });
  playTone({ freq: 990, duration: 0.14, gain: 0.16, delay: 0.08 });
}
function playWrong() {
  playTone({ freq: 220, freqEnd: 110, duration: 0.28, type: 'square', gain: 0.10 });
}
function playWin() {
  [523, 659, 784, 1046].forEach((f, i) => {
    playTone({ freq: f, duration: i === 3 ? 0.28 : 0.12, gain: 0.18, delay: i * 0.11 });
  });
}
function playLose() {
  [440, 330, 220].forEach((f, i) => {
    playTone({ freq: f, duration: i === 2 ? 0.4 : 0.2, gain: 0.14, type: 'triangle', delay: i * 0.18 });
  });
}

function setMuted(m) {
  muted = m;
  try { localStorage.setItem('hangman-muted', m ? 'true' : 'false'); } catch (e) {}
  const btn = document.getElementById('mute-btn');
  if (btn) {
    btn.textContent = m ? '🔇' : '🔊';
    btn.classList.toggle('muted', m);
    btn.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound');
  }
}

function pickMascot() {
  const choices = MASCOTS.filter(m => m !== lastMascot);
  const m = choices[Math.floor(Math.random() * choices.length)];
  lastMascot = m;
  return m;
}

function setMascot(name) {
  document.querySelectorAll('.mascot-body').forEach(el => {
    el.classList.toggle('active', el.dataset.mascot === name);
  });
}

function slugify(word) {
  return word.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function probeImage(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

async function fetchWikiThumb(title) {
  const t = encodeURIComponent(title.replace(/\s+/g, '_'));
  try {
    const resp = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${t}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    return (data.thumbnail && data.thumbnail.source) ||
           (data.originalimage && data.originalimage.source) || null;
  } catch (e) {
    return null;
  }
}

async function resolveImage(category, word, wikiTitle) {
  const slug = slugify(word);
  const key = `${category}/${slug}`;

  let localFiles = localManifestCache.get(key);
  if (localFiles === undefined) {
    const declared = (typeof LOCAL_IMAGES !== 'undefined' ? LOCAL_IMAGES : {})[key];
    localFiles = declared && declared.length ? declared : null;
    localManifestCache.set(key, localFiles);
  }
  if (localFiles && localFiles.length) {
    const file = localFiles[Math.floor(Math.random() * localFiles.length)];
    const url = `images/${key}/${encodeURIComponent(file)}`;
    if (await probeImage(url)) return { url, source: 'local' };
  }

  let wikiUrl;
  if (wikiCache.has(key)) {
    wikiUrl = wikiCache.get(key);
  } else {
    wikiUrl = await fetchWikiThumb(wikiTitle || word);
    wikiCache.set(key, wikiUrl);
  }
  if (!wikiUrl) return { url: null, source: null };
  const articleTitle = (wikiTitle || word).replace(/\s+/g, '_');
  return {
    url: wikiUrl,
    source: 'wiki',
    attributionUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(articleTitle)}`
  };
}

let lastChancesLeft = 0;

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }
function letterCount(w) { return w.replace(/[^a-zA-Z]/g, '').length; }

function pickWord() {
  const pool = WORDS[state.category].filter(entry => {
    const len = letterCount(entry.word);
    const d = DIFFICULTY[state.difficulty];
    return len >= d.min && len <= d.max;
  });
  const fresh = pool.filter(e => !state.recent.includes(e.word));
  const choices = fresh.length > 0 ? fresh : pool;
  const pick = choices[Math.floor(Math.random() * choices.length)];
  state.recent.push(pick.word);
  if (state.recent.length > 5) state.recent.shift();
  return pick;
}

function showScreen(name) {
  $$('.screen').forEach(s => s.classList.remove('active'));
  $('#' + name).classList.add('active');
}

function buildAlphabet() {
  const container = $('#alphabet');
  container.innerHTML = '';
  for (let c = 65; c <= 90; c++) {
    const letter = String.fromCharCode(c);
    const btn = document.createElement('button');
    btn.className = 'letter-btn';
    btn.textContent = letter;
    btn.dataset.letter = letter;
    btn.addEventListener('click', () => {
      btn.classList.add('popping');
      setTimeout(() => btn.classList.remove('popping'), 220);
      guessLetter(letter);
    });
    container.appendChild(btn);
  }
}

function guessLetter(letter) {
  if (state.correct.has(letter) || state.wrong.has(letter)) return;
  if (state.chancesLeft <= 0) return;
  let found = false;
  for (let i = 0; i < state.word.length; i++) {
    if (state.word[i].toUpperCase() === letter) {
      state.revealed.add(i);
      found = true;
    }
  }
  if (found) {
    state.correct.add(letter);
    triggerHappy();
    playCorrect();
  } else {
    state.wrong.add(letter);
    state.chancesLeft--;
    triggerShake();
    playWrong();
  }
  render();
  checkEnd();
}

function useHint() {
  if (state.chancesLeft <= 1) return;
  const unrevealed = [];
  for (let i = 0; i < state.word.length; i++) {
    const ch = state.word[i];
    if (/[a-zA-Z]/.test(ch) && !state.revealed.has(i)) unrevealed.push(i);
  }
  if (unrevealed.length === 0) return;
  const idx = unrevealed[Math.floor(Math.random() * unrevealed.length)];
  const letter = state.word[idx].toUpperCase();
  for (let i = 0; i < state.word.length; i++) {
    if (state.word[i].toUpperCase() === letter) state.revealed.add(i);
  }
  state.correct.add(letter);
  state.chancesLeft--;
  render();
  checkEnd();
}

function triggerShake() {
  const m = $('#mascot');
  m.classList.remove('shaking');
  void m.offsetWidth;
  m.classList.add('shaking');
  setTimeout(() => m.classList.remove('shaking'), 450);
}

function renderWord(reveal) {
  const display = $('#word-display');
  display.innerHTML = '';
  for (let i = 0; i < state.word.length; i++) {
    const ch = state.word[i];
    const span = document.createElement('span');
    span.className = 'letter-slot';
    if (!/[a-zA-Z]/.test(ch)) {
      span.classList.add('space');
      span.innerHTML = ch === ' ' ? '&nbsp;&nbsp;' : ch;
    } else if (reveal || state.revealed.has(i)) {
      span.classList.add('revealed');
      span.textContent = ch.toUpperCase();
    } else {
      span.textContent = '_';
    }
    display.appendChild(span);
  }
}

function renderAlphabet() {
  $$('.letter-btn').forEach(btn => {
    const l = btn.dataset.letter;
    btn.classList.remove('correct', 'wrong');
    btn.disabled = false;
    if (state.correct.has(l)) {
      btn.classList.add('correct');
      btn.disabled = true;
    } else if (state.wrong.has(l)) {
      btn.classList.add('wrong');
      btn.disabled = true;
    }
  });
}

const HEART_PATH = 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z';

function buildHearts() {
  const h = $('#hearts');
  h.innerHTML = '';
  for (let i = 0; i < state.maxChances; i++) {
    const slot = document.createElement('span');
    slot.className = 'heart-slot';
    slot.innerHTML = `
      <svg class="heart-bg" viewBox="0 0 24 24"><path d="${HEART_PATH}"/></svg>
      <svg class="heart-fg alive" viewBox="0 0 24 24"><path d="${HEART_PATH}"/></svg>
    `;
    h.appendChild(slot);
  }
  lastChancesLeft = state.maxChances;
}

function spawnHeartParticles(slot) {
  const colors = ['#ff5b8a', '#ffb6c1', '#ff7eb3', '#ffd1dc'];
  const rect = slot.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  for (let i = 0; i < 8; i++) {
    const p = document.createElement('span');
    p.className = 'heart-particle';
    p.style.background = colors[Math.floor(Math.random() * colors.length)];
    p.style.left = (cx - 2) + 'px';
    p.style.top = (cy - 2) + 'px';
    p.style.position = 'fixed';
    const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 18 + Math.random() * 16;
    p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
    p.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
    p.style.zIndex = 50;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}

function renderHearts() {
  const h = $('#hearts');
  if (h.children.length !== state.maxChances) buildHearts();
  Array.from(h.children).forEach((slot, i) => {
    const fg = slot.querySelector('.heart-fg');
    if (i < state.chancesLeft) {
      fg.classList.remove('lost', 'gone');
      fg.classList.add('alive');
    } else if (i < lastChancesLeft) {
      fg.classList.remove('alive', 'gone');
      fg.classList.add('lost');
      spawnHeartParticles(slot);
      setTimeout(() => fg.classList.add('gone'), 650);
    } else {
      fg.classList.remove('alive', 'lost');
      fg.classList.add('gone');
    }
  });
  lastChancesLeft = state.chancesLeft;
}

const MOUTH_PATHS = {
  smile:   'M88 138 Q100 150 112 138',
  neutral: 'M88 141 L112 141',
  frown:   'M88 145 Q100 132 112 145'
};
let prevMouth = '';

function renderMascot() {
  const sadness = state.maxChances > 0 ? (state.maxChances - state.chancesLeft) / state.maxChances : 0;
  let next;
  if (sadness < 0.34) next = 'smile';
  else if (sadness < 0.67) next = 'neutral';
  else next = 'frown';

  const mouth = $('#mouth');
  if (next !== prevMouth) {
    mouth.setAttribute('d', MOUTH_PATHS[next]);
    mouth.classList.remove('mouth-pulse');
    void mouth.offsetWidth;
    mouth.classList.add('mouth-pulse');
    prevMouth = next;
  }

  const tearThresholds = [0.5, 0.75, 0.95];
  tearThresholds.forEach((t, i) => {
    const el = document.getElementById(`tear-${i + 1}`);
    if (sadness >= t) el.classList.add('show');
    else el.classList.remove('show');
  });
}

function triggerHappy() {
  const m = $('#mascot');
  m.classList.remove('happy');
  void m.offsetWidth;
  m.classList.add('happy');
  setTimeout(() => m.classList.remove('happy'), 600);
}

function renderHint() {
  const btn = $('#hint-btn');
  let noUnrevealed = true;
  for (let i = 0; i < state.word.length; i++) {
    if (/[a-zA-Z]/.test(state.word[i]) && !state.revealed.has(i)) { noUnrevealed = false; break; }
  }
  btn.disabled = state.chancesLeft <= 1 || noUnrevealed;
}

function renderScore() {
  $('#score-game').textContent = state.score;
  $('#score-menu').textContent = state.score;
  $('#reset-score-btn').disabled = state.score === 0;
}

function render() {
  renderWord(false);
  renderAlphabet();
  renderHearts();
  renderMascot();
  renderHint();
  renderScore();
}

function checkEnd() {
  let allRevealed = true;
  for (let i = 0; i < state.word.length; i++) {
    if (/[a-zA-Z]/.test(state.word[i]) && !state.revealed.has(i)) { allRevealed = false; break; }
  }
  if (allRevealed) {
    state.score++;
    renderScore();
    showEnd(true);
    spawnConfetti();
    playWin();
  } else if (state.chancesLeft <= 0) {
    renderWord(true);
    showEnd(false);
    playLose();
  }
}

function showEnd(won) {
  $('#end-banner').textContent = won ? '🎉' : '🐼';
  const frame = $('#picture-frame');
  frame.classList.toggle('lost', !won);
  frame.innerHTML = `<span class="pic-emoji">${state.emoji || (won ? '⭐' : '💭')}</span>`;
  $('#end-title').textContent = won ? 'You did it!' : 'Aww, try again!';
  $('#end-word').textContent = state.word;
  $('#end-fact').textContent = state.fact;
  const credit = $('#picture-credit');
  credit.style.display = 'none';
  credit.removeAttribute('href');
  $('#end-overlay').classList.add('active');

  const word = state.word;
  resolveImage(state.category, word, state.wikiTitle).then(result => {
    if (!result || !result.url) return;
    if ($('#end-word').textContent !== word) return;
    if (!$('#end-overlay').classList.contains('active')) return;
    const img = new Image();
    img.onload = () => {
      if ($('#end-word').textContent !== word) return;
      if (!$('#end-overlay').classList.contains('active')) return;
      img.alt = word;
      img.className = 'pic-image';
      frame.innerHTML = '';
      frame.appendChild(img);
      if (result.source === 'wiki' && result.attributionUrl) {
        credit.href = result.attributionUrl;
        credit.style.display = 'block';
      }
    };
    img.src = result.url;
  });
}

function hideEnd() { $('#end-overlay').classList.remove('active'); }

function spawnConfetti() {
  const container = $('#confetti-container');
  container.innerHTML = '';
  const colors = ['#ff6b9d', '#ffd93d', '#6bcf7f', '#4dabf7', '#cd7eff', '#ffa46b'];
  for (let i = 0; i < 50; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti';
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = Math.random() * 0.6 + 's';
    piece.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    container.appendChild(piece);
  }
  setTimeout(() => { container.innerHTML = ''; }, 3800);
}

function startRound() {
  const pick = pickWord();
  state.word = pick.word;
  state.fact = pick.fact;
  state.emoji = pick.emoji;
  state.wikiTitle = pick.wiki || pick.word;
  state.revealed = new Set();
  state.correct = new Set();
  state.wrong = new Set();
  state.maxChances = DIFFICULTY[state.difficulty].chances;
  state.chancesLeft = state.maxChances;
  hideEnd();
  showScreen('game');
  setMascot(pickMascot());
  updateCategoryBanner();
  prevMouth = '';
  buildHearts();
  render();
}

function setupMenu() {
  let cat = null, diff = null;
  $$('.category-grid button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.category-grid button').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      cat = btn.dataset.cat;
      maybeEnableStart();
    });
  });
  $$('.difficulty-row button').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.difficulty-row button').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      diff = btn.dataset.diff;
      maybeEnableStart();
    });
  });
  function maybeEnableStart() {
    $('#start-btn').disabled = !(cat && diff);
  }
  $('#start-btn').addEventListener('click', () => {
    if (!cat || !diff) return;
    state.category = cat;
    state.difficulty = diff;
    state.recent = [];
    startRound();
  });
  $('#reset-score-btn').addEventListener('click', () => {
    if (state.score === 0) return;
    state.score = 0;
    renderScore();
  });
}

function init() {
  buildAlphabet();
  setupMenu();
  renderScore();
  setMuted(muted);
  $('#mute-btn').addEventListener('click', () => {
    setMuted(!muted);
    if (!muted) playCorrect();
  });
  $('#hint-btn').addEventListener('click', useHint);
  $('#quit-btn').addEventListener('click', () => {
    hideEnd();
    showScreen('menu');
    renderScore();
  });
  $('#next-btn').addEventListener('click', startRound);
  $('#menu-btn').addEventListener('click', () => {
    hideEnd();
    showScreen('menu');
    renderScore();
  });
  document.addEventListener('keydown', e => {
    if (!$('#game').classList.contains('active')) return;
    if ($('#end-overlay').classList.contains('active')) return;
    const k = e.key.toUpperCase();
    if (k.length === 1 && k >= 'A' && k <= 'Z') {
      const btn = document.querySelector(`.letter-btn[data-letter="${k}"]`);
      if (btn && !btn.disabled) btn.click();
    }
  });
}

init();
