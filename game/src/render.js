// The DOM renderer: one function per screen, each rebuilding #screen from the game
// state. Words come from the dictionary (letters only), so building HTML from them is
// safe; nothing here ever reads the network.

import {
  ROUNDS_PER_GAME, ROUND_SECONDS, SCORE_MEDIUM, SCORE_ROUND,
} from './config.js';
import {
  SCREEN_GAME_OVER, SCREEN_HOWTO, SCREEN_PLAY, SCREEN_ROUND_END, exampleChain,
} from './game.js';
import { snipLetter } from './dictionary.js';

const screenEl = document.getElementById('screen');
const bestEl = document.getElementById('bestLine');

function upper(word) {
  return word.toUpperCase();
}

/** The letter index snipped to get from `from` to `to` (or -1 when they differ more). */
function cutIndex(from, to) {
  for (let i = 0; i < from.length; i += 1) {
    if (snipLetter(from, i) === to) return i;
  }
  return -1;
}

/** A chain of words as tiles, with the snipped letter named on each arrow. */
function chainHtml(chain) {
  const parts = [];
  chain.forEach((word, step) => {
    if (step > 0) {
      const cut = cutIndex(chain[step - 1], word);
      const letter = cut === -1 ? '?' : upper(chain[step - 1][cut]);
      parts.push(`<span class="snip">✂&nbsp;<s>${letter}</s>&nbsp;→</span>`);
    }
    parts.push(`<span class="word">${upper(word)}</span>`);
  });
  return `<div class="chain">${parts.join('')}</div>`;
}

function heartsHtml(hearts, total) {
  let out = '';
  for (let i = 0; i < total; i += 1) {
    out += i < hearts ? '<span>♥</span>' : '<span class="lost">♡</span>';
  }
  return out;
}

/** Five dots for five rounds: won ●, lost ✕, current ◉, upcoming ○. */
function roundsDots(game) {
  let out = '';
  for (let i = 0; i < ROUNDS_PER_GAME; i += 1) {
    if (i < game.roundIndex) {
      out += game.roundResults[i] === 'won' ? '<span class="won">●</span>' : '<span class="lost">✕</span>';
    } else if (i === game.roundIndex) out += '<span class="current">◉</span>';
    else out += '<span>○</span>';
  }
  return out;
}

function renderHowto() {
  const chain = exampleChain();
  screenEl.innerHTML = `
    <h1><span class="scissors">✂</span> WORD DIET</h1>
    <p class="tagline">The word-slimming game. Snip one letter at a time — every word left
    standing must still be a real word.</p>
    <div class="card twist">
      <h2>The twist: you don't build words, you slim them</h2>
      <p>A 7-letter word has to become a 3-letter word in exactly four snips — and every
      cut in between has to leave a real word. One wrong snip costs a heart; a cut that
      strands the word with nowhere to go costs you the round unless you undo it.</p>
    </div>
    <div class="card example">
      <h2 style="margin:0">One round, slimmed</h2>
      ${chainHtml(chain)}
    </div>
    <div class="cols">
      <div class="card">
        <h2 style="margin:0 0 8px">How to play</h2>
        <ol class="steps">
          <li><b>Snip a letter</b> — click a tile (or keys <b>1–7</b> + Enter). What's left
          must be a real word — or it pops back and costs a heart.</li>
          <li><b>Slim to 3 letters</b> — four good snips finish the round. Stuck?
          Undo (<b>U</b>) and cut somewhere else.</li>
          <li><b>Five rounds · 3 hearts · 90 seconds a round.</b> Longer streaks pay
          more; a fast finish pays a bonus.</li>
        </ol>
      </div>
      <div class="card">
        <h2 style="margin:0 0 8px">Controls</h2>
        <dl class="controls">
          <dt>Click / 1–7</dt><dd>Pick a letter to snip</dd>
          <dt>← → + Enter</dt><dd>Move the pick, then snip it</dd>
          <dt>H</dt><dd>Hint — a safe cut</dd>
          <dt>U</dt><dd>Undo the last snip</dd>
          <dt>R</dt><dd>Restart the round</dd>
        </dl>
        <p class="score-list">Snips <b>+20 / +25 / +30 / +35</b> as your streak grows ·
        round <b>+${SCORE_ROUND}</b> · 60s left <b>+$30</b>, 30s left <b>+$${SCORE_MEDIUM}</b>.</p>
      </div>
    </div>
    <button class="big-button" data-action="start">Start slimming ✂</button>`;
}

function renderPlay(game) {
  const round = game.round;
  const tiles = [...round.word].map((letter, i) => {
    const classes = ['tile'];
    if (game.selected === i) classes.push('selected');
    if (game.hintIndex === i) classes.push('hinted');
    if (game.shakeIndex === i) classes.push('shake');
    return `<button class="${classes.join(' ')}" data-action="tile" data-index="${i}" aria-label="Snip letter ${upper(letter)}">${upper(letter)}</button>`;
  }).join('');
  const cuttings = round.cuttings.length === 0
    ? 'Snipped letters land here.'
    : `Snipped: ${round.cuttings.map((ch) => `<span class="cut">${upper(ch)}</span>`).join('')}`;
  const trail = round.chain.map((w) => `<b>${upper(w)}</b>`).join(' → ');
  const pct = Math.round((round.secondsLeft / ROUND_SECONDS) * 100);
  const low = round.secondsLeft <= 15 ? ' low' : '';
  screenEl.innerHTML = `
    <div class="hud">
      <span>Round ${game.roundIndex + 1} / ${ROUNDS_PER_GAME}</span>
      <span>Score ${game.totalScore + round.roundPoints}</span>
      <span class="hearts" aria-label="${round.hearts} hearts left">${heartsHtml(round.hearts, 3)}</span>
      <span class="timer${low}">
        <span class="bar"><i id="timerBar" style="width:${pct}%"></i></span>
        <span class="secs" id="timerSecs">${round.secondsLeft}s</span>
      </span>
    </div>
    <div class="word-row">${tiles}</div>
    <div class="tray">✂ ${cuttings}</div>
    <div class="trail">${trail}</div>
    <div class="msg ${game.feedback.kind}">${game.feedback.text}</div>
    <div class="actions">
      <button class="action primary" data-action="hint" ${round.hintsLeft <= 0 ? 'disabled' : ''}>💡 Hint (${round.hintsLeft} left)</button>
      <button class="action" data-action="undo" ${round.chain.length <= 1 ? 'disabled' : ''}>↩ Undo</button>
      <button class="action" data-action="restart">↻ Restart round</button>
      <button class="action" data-action="howto">? How to play</button>
    </div>
    <div class="rounds">${roundsDots(game)}</div>`;
  game.shakeIndex = -1;
}

function renderRoundEnd(game) {
  const round = game.round;
  const won = round.status === 'won';
  const snipPoints = won ? round.roundPoints - SCORE_ROUND - round.speedBonus : 0;
  const breakdown = won
    ? `<div class="breakdown">
        <div class="row"><span>Snips</span><span>+${snipPoints}</span></div>
        <div class="row"><span>Round bonus</span><span>+${SCORE_ROUND}</span></div>
        <div class="row"><span>Speed bonus</span><span>+${round.speedBonus}</span></div>
        <div class="row total"><span>Round total</span><span>+${round.roundPoints}</span></div>
      </div>`
    : `<p class="sub">No points this round — the word never slimmed down.</p>`;
  const nextLabel = game.roundIndex + 1 >= ROUNDS_PER_GAME ? 'See the final weigh-in' : `Round ${game.roundIndex + 2} →`;
  screenEl.innerHTML = `
    <div class="card result">
      <h2>${won ? '✂ Round slimmed!' : 'Round lost'}</h2>
      <p class="sub">${game.feedback.text}</p>
      ${chainHtml(round.chain)}
      ${breakdown}
      <p class="total">Total score <span>${game.totalScore}</span> · Rounds won ${game.roundsWon} / ${game.roundIndex + 1}</p>
      <button class="big-button" data-action="next">${nextLabel}</button>
    </div>`;
}

function renderGameOver(game, best) {
  const isNewBest = best.isNewBest;
  const chain = game.bestChain === null ? '' : chainHtml(game.bestChain);
  screenEl.innerHTML = `
    <div class="card result">
      <h2>Final weigh-in ⚖️</h2>
      <p class="sub">Five rounds of slimming, done.</p>
      <p class="total">Total score <span>${game.totalScore}</span></p>
      <p class="sub">Rounds won: ${game.roundsWon} / ${ROUNDS_PER_GAME} · Best round: ${game.bestRoundPoints} points</p>
      ${isNewBest ? '<p class="sub"><b>🎉 New best score!</b></p>' : ''}
      ${chain === '' ? '' : `<p class="sub">Best slim of the game:</p>${chain}`}
      <p class="sub">Best score on this machine: ${best.value}</p>
      <button class="big-button" data-action="start">Play again ✂</button>
      <p class="fineprint">Press Enter or click to play again.</p>
    </div>`;
}

/** Paint the current screen, and the best-score line in the header. */
export function render(game, best) {
  bestEl.textContent = best.value > 0 ? `Best: ${best.value}` : '';
  if (game.screen === SCREEN_HOWTO) renderHowto();
  else if (game.screen === SCREEN_PLAY) renderPlay(game);
  else if (game.screen === SCREEN_ROUND_END) renderRoundEnd(game);
  else if (game.screen === SCREEN_GAME_OVER) renderGameOver(game, best);
}

/** The clock's light touch: move the bar and the seconds, nothing else. */
export function updateTimer(game) {
  if (game.screen !== SCREEN_PLAY) return;
  const bar = document.getElementById('timerBar');
  const secs = document.getElementById('timerSecs');
  if (bar === null || secs === null) return;
  bar.style.width = `${Math.round((game.round.secondsLeft / ROUND_SECONDS) * 100)}%`;
  secs.textContent = `${game.round.secondsLeft}s`;
  const timer = bar.closest('.timer');
  if (timer !== null) timer.classList.toggle('low', game.round.secondsLeft <= 15);
}
