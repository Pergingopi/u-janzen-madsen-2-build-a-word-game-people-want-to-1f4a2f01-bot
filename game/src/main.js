// Branchword — grow a word one letter at a time.
// Round r starts from a word of 3+r-1 letters. Type any dictionary word
// that uses every letter of the current word plus exactly one new letter.
// 7 rounds to win. 3 lives, 60 seconds per round, hints cost 15 points.
// `?seed=N` picks the start word, `?shot=start|play|end` stages a scene.
import { WORD_SET, growths } from './words.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') >>> 0;
const shot = params.get('shot') || '';

const ROUNDS = 7;
const ROUND_SECONDS = 60;
const START_LIVES = 3;

// Every seeded start word has a full 7-growth chain to a 10-letter word
// (verified: ART > RATE > GREAT > GARNET > GARNETS > GRANITES >
//  MASTERING > MARKETINGS), so the win is always reachable.
const START_WORDS = ['ART', 'EAR', 'EAT', 'ERA', 'RAG', 'RAT', 'SEA', 'SIR'];

// Staged screenshot scenes: the state each `?shot=` value shows.
const STAGED = {
  start: { screen: 'title', word: null, round: 1, score: 0, streak: 0, timeLeft: ROUND_SECONDS, history: null, message: '' },
  play: { screen: 'play', word: 'GARNET', round: 4, score: 320, streak: 3, timeLeft: 41, history: ['ART', 'RATE', 'GREAT', 'GARNET'], message: '+70 — nice growth!', messageKind: 'good' },
  end: { screen: 'win', word: 'MARKETINGS', round: ROUNDS, score: 1240, streak: 7, timeLeft: ROUND_SECONDS, history: ['ART', 'RATE', 'GREAT', 'GARNET', 'GARNETS', 'GRANITES', 'MASTERING', 'MARKETINGS'], message: '' },
};

const state = {
  screen: 'title', // title | play | win | lose
  round: 1,
  word: '',
  score: 0,
  lives: START_LIVES,
  streak: 0,
  best: 0,
  timeLeft: ROUND_SECONDS,
  timer: null,
  history: [],
  message: '',
  messageKind: '',
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickStart() {
  const rnd = mulberry32(seed);
  const good = START_WORDS.filter((s) => growths(s).length > 0);
  return good[Math.floor(rnd() * good.length)] || START_WORDS[0];
}

/** Points for a valid growth: length × 10 + time left + streak × 5. */
function scoreFor(wordLen, timeLeft, streak) {
  return wordLen * 10 + timeLeft + streak * 5;
}

/**
 * Pure guess validation. Returns { ok: true } or { ok: false, message, fatal }
 * where fatal means the guess costs a life (unknown word / wrong letters)
 * and non-fatal means only a message (wrong length).
 */
function validateGuess(current, raw) {
  if (raw.length !== current.length + 1) {
    return { ok: false, fatal: false, message: `That word is ${raw.length} letters — you need ${current.length + 1}.` };
  }
  if (!WORD_SET.has(raw)) {
    return { ok: false, fatal: true, message: `"${raw}" is not in the dictionary.` };
  }
  if (!growths(current).includes(raw)) {
    return { ok: false, fatal: true, message: `"${raw}" must reuse every letter of ${current} plus one new letter.` };
  }
  return { ok: true };
}

function renderHud() {
  $('score').textContent = state.score;
  $('best').textContent = state.best;
  $('round').textContent = Math.min(state.round, ROUNDS);
  $('lives').textContent = '♥'.repeat(state.lives) + '♡'.repeat(Math.max(0, START_LIVES - state.lives));
  $('streak').textContent = state.streak;
  $('time').textContent = state.timeLeft + 's';
  $('timebar').style.width = (100 * state.timeLeft / ROUND_SECONDS) + '%';
}

function renderBoard() {
  $('word').textContent = [...state.word].join(' ');
  $('target-len').textContent = state.word.length + 1;
  const opts = growths(state.word);
  $('options').textContent = opts.length + ' possible word' + (opts.length === 1 ? '' : 's');
  const msg = $('message');
  msg.textContent = state.message;
  msg.className = 'message ' + (state.messageKind || '');
  $('history').innerHTML = state.history.map((h, i) =>
    `<li><span class="h-round">R${i + 1}</span> <span class="h-word">${h}</span></li>`).join('');
}

function renderScreens() {
  for (const id of ['title', 'play', 'win', 'lose']) {
    $(id + '-screen').classList.toggle('hidden', state.screen !== id);
  }
  const playing = state.screen === 'play';
  $('input').disabled = !playing;
  $('guess').disabled = !playing;
  $('hint').disabled = !playing;
  $('final-score').textContent = state.score;
  $('final-word').textContent = state.word;
  $('final-round').textContent = Math.min(state.round, ROUNDS);
  $('win-word').textContent = state.word;
  $('win-score').textContent = state.score;
}

function render() {
  renderHud();
  renderBoard();
  renderScreens();
}

function setMessage(text, kind) {
  state.message = text;
  state.messageKind = kind || '';
}

function stopTimer() {
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
}

function startTimer() {
  stopTimer();
  state.timeLeft = ROUND_SECONDS;
  state.timer = setInterval(() => {
    state.timeLeft -= 1;
    if (state.timeLeft <= 0) {
      stopTimer();
      loseLife('Time ran out!');
    }
    render();
  }, 1000);
}

function loseLife(reason) {
  state.lives -= 1;
  state.streak = 0;
  setMessage(reason + ' You lost a life.', 'bad');
  if (state.lives <= 0) {
    stopTimer();
    state.screen = 'lose';
  } else {
    startTimer();
  }
  render();
}

function acceptGrowth(raw) {
  const gained = scoreFor(raw.length, state.timeLeft, state.streak);
  state.score += gained;
  state.streak += 1;
  state.best = Math.max(state.best, state.score);
  state.history.push(raw);
  state.word = raw;
  setMessage(`+${gained} — nice growth!`, 'good');
  if (state.round >= ROUNDS) {
    stopTimer();
    state.screen = 'win';
    state.best = Math.max(state.best, state.score);
  } else {
    state.round += 1;
    startTimer();
  }
  render();
}

function submitGuess() {
  const raw = $('input').value.trim().toUpperCase();
  $('input').value = '';
  $('input').focus();
  if (!raw) return;
  const verdict = validateGuess(state.word, raw);
  if (!verdict.ok) {
    if (verdict.fatal) loseLife(verdict.message);
    else { setMessage(verdict.message, 'bad'); render(); }
    return;
  }
  acceptGrowth(raw);
}

function hint() {
  const opts = growths(state.word);
  if (!opts.length) return;
  const rnd = mulberry32(seed + state.round * 97 + state.score);
  const pick = opts[Math.floor(rnd() * opts.length)];
  state.score = Math.max(0, state.score - 15);
  setMessage(`Hint (−15): try "${pick}"`, 'hint');
  render();
}

function newGame() {
  stopTimer();
  state.screen = 'play';
  state.round = 1;
  state.word = pickStart();
  state.score = 0;
  state.lives = START_LIVES;
  state.streak = 0;
  state.history = [state.word];
  setMessage(`Grow ${state.word} by one letter!`, '');
  startTimer();
  render();
  $('input').focus();
}

function stageShot() {
  const staged = STAGED[shot];
  if (!staged) return;
  Object.assign(state, {
    screen: staged.screen,
    word: staged.word || pickStart(),
    round: staged.round,
    score: staged.score,
    streak: staged.streak,
    timeLeft: staged.timeLeft,
    history: staged.history || [state.word || pickStart()],
    message: staged.message || '',
    messageKind: staged.messageKind || '',
  });
  if (staged.history) state.history = staged.history;
  render();
}

$('start').addEventListener('click', newGame);
$('again').addEventListener('click', newGame);
$('retry').addEventListener('click', newGame);
$('guess').addEventListener('click', submitGuess);
$('hint').addEventListener('click', hint);
$('input').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitGuess(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && state.screen === 'title') newGame();
  if (e.key.toLowerCase() === 'h' && state.screen === 'play') hint();
});

state.word = pickStart();
state.history = [state.word];
if (shot) stageShot(); else render();
