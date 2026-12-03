// Boot and the one loop: ?seed=N fixes the five opening words. ?shot=howto|play|oops|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. Otherwise the game runs on clicks, keys and a
// one-second clock.

import { BEST_KEY } from './config.js';
import { createGame, hint, nextRound, showHowto, snip, startGame, tick, undo, restartRound } from './game.js';
import { createInput } from './input.js';
import { createRandom } from './random.js';
import { render, updateTimer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const game = createGame(createRandom(seed));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

let bestState = { value: readBest(), isNewBest: false };

function announce(message) {
  status.textContent = message;
}

function after() {
  render(game, bestState);
  if (game.screen === 'howto') announce('Word Diet. How to play. Press Enter or click Start slimming to play.');
  else if (game.screen === 'gameOver') announce(`Game over. Total score ${game.totalScore}. Best ${bestState.value}.`);
  else announce(game.feedback.text);
}

function runShot(name) {
  bestState = stageShot(name, game);
  render(game, bestState);
  let painted = 0;
  function paint() {
    render(game, bestState);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  function dispatch(action, arg) {
    if (action === 'start') {
      startGame(game);
      bestState = { value: bestState.value, isNewBest: false };
    } else if (action === 'tile') snip(game, arg);
    else if (action === 'select') game.selected = arg;
    else if (action === 'snipSelected') snip(game, game.selected < 0 ? 0 : game.selected);
    else if (action === 'hint') hint(game);
    else if (action === 'undo') undo(game);
    else if (action === 'restart') restartRound(game);
    else if (action === 'howto') showHowto(game);
    else if (action === 'next') {
      nextRound(game);
      if (game.screen === 'gameOver' && game.totalScore > bestState.value) {
        saveBest(game.totalScore);
        bestState = { value: game.totalScore, isNewBest: true };
      }
    } else return;
    after();
  }

  createInput(dispatch, () => ({
    screen: game.screen,
    wordLength: game.round.word.length,
    selected: game.selected,
  }));

  setInterval(() => {
    if (game.screen !== 'play') return;
    tick(game, 1);
    if (game.screen === 'roundEnd') after();
    else updateTimer(game);
  }, 1000);

  after();
}

if (shot) runShot(shot);
else runGame();
