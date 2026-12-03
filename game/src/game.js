// The game itself: five rounds, no DOM in here. A round deals a 7-letter word; the
// player snips one letter at a time and every word left standing must be a real word,
// until a 3-letter word is reached. Wrong snips cost hearts, dead ends ask for an undo,
// and a finished round pays points plus a speed bonus.

import {
  HEARTS_PER_ROUND, HINTS_PER_ROUND, ROUNDS_PER_GAME, ROUND_SECONDS,
  SCORE_FAST, SCORE_FAST_SECONDS_LEFT, SCORE_MEDIUM, SCORE_MEDIUM_SECONDS_LEFT,
  SCORE_ROUND, SCORE_SNIP_BASE, SCORE_SNIP_STREAK, START_LENGTH, TARGET_LENGTH,
} from './config.js';
import { bestCut, canReachTarget, isDeadEnd, isWord, listStarters, snipLetter } from './dictionary.js';
import { randomInt, shuffled } from './random.js';

export const SCREEN_HOWTO = 'howto';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_GAME_OVER = 'gameOver';

/** A fresh round for `startWord`: the word, its chain so far, and its own clock. */
function newRound(startWord) {
  return {
    start: startWord,
    word: startWord,
    chain: [startWord],
    cuttings: [],
    snipPoints: [],
    hearts: HEARTS_PER_ROUND,
    hintsLeft: HINTS_PER_ROUND,
    secondsLeft: ROUND_SECONDS,
    streak: 0,
    status: 'playing',
    roundPoints: 0,
    speedBonus: 0,
  };
}

/** A fresh game: five opening words drawn from the dictionary's starters. */
export function createGame(random) {
  const starters = shuffled(random, listStarters());
  const picked = [];
  const seen = new Set();
  for (const word of starters) {
    if (picked.length >= ROUNDS_PER_GAME) break;
    if (!seen.has(word)) {
      seen.add(word);
      picked.push(word);
    }
  }
  // The dictionary always holds far more starters than a game needs; the loop above
  // is a guard, not a path the game takes.
  while (picked.length < ROUNDS_PER_GAME) picked.push(starters[randomInt(random, starters.length)]);
  return {
    screen: SCREEN_HOWTO,
    random,
    starters: picked,
    roundIndex: 0,
    round: newRound(picked[0]),
    roundResults: [],
    totalScore: 0,
    roundsWon: 0,
    bestChain: null,
    bestRoundPoints: 0,
    feedback: { kind: 'info', text: 'Snip a letter. What is left must still be a real word.' },
    selected: -1,
    hintIndex: -1,
    shakeIndex: -1,
    over: false,
  };
}

/** Start (or restart) the game from the how-to screen. */
export function startGame(game) {
  game.roundIndex = 0;
  game.round = newRound(game.starters[0]);
  game.roundResults = [];
  game.totalScore = 0;
  game.roundsWon = 0;
  game.bestChain = null;
  game.bestRoundPoints = 0;
  game.screen = SCREEN_PLAY;
  game.feedback = { kind: 'info', text: `Round 1 of ${ROUNDS_PER_GAME}: slim ${game.round.word.toUpperCase()} down to ${TARGET_LENGTH} letters.` };
  game.selected = -1;
  game.hintIndex = -1;
  game.shakeIndex = -1;
}

/** Back to the how-to screen; the game in progress is dropped. */
export function showHowto(game) {
  game.screen = SCREEN_HOWTO;
}

/** One second of the round clock. A run-out round is lost, whatever its word. */
export function tick(game, seconds) {
  if (game.screen !== SCREEN_PLAY || game.round.status !== 'playing') return;
  game.round.secondsLeft = Math.max(0, game.round.secondsLeft - seconds);
  if (game.round.secondsLeft === 0) loseRound(game, 'Time ran out.');
}

/** Snip the letter at `index` of the round's word. Returns true when it was a word. */
export function snip(game, index) {
  const round = game.round;
  if (game.screen !== SCREEN_PLAY || round.status !== 'playing') return false;
  if (index < 0 || index >= round.word.length) return false;
  game.selected = -1;
  game.hintIndex = -1;
  const letter = round.word[index];
  const next = snipLetter(round.word, index);
  if (!isWord(next)) {
    round.hearts -= 1;
    round.streak = 0;
    game.shakeIndex = index;
    game.feedback = {
      kind: 'bad',
      text: `"${next.toUpperCase()}" is not a word — the letter pops back.`,
    };
    if (round.hearts <= 0) loseRound(game, 'Out of hearts.');
    return false;
  }
  game.shakeIndex = -1;
  round.streak += 1;
  const points = SCORE_SNIP_BASE + SCORE_SNIP_STREAK * round.streak;
  round.cuttings.push(letter);
  round.snipPoints.push(points);
  round.roundPoints += points;
  round.word = next;
  round.chain.push(next);
  if (next.length === TARGET_LENGTH) {
    winRound(game);
    return true;
  }
  if (isDeadEnd(next)) {
    game.feedback = {
      kind: 'warn',
      text: `"${next.toUpperCase()}" is a word, but it cannot slim down any further — undo and try another cut.`,
    };
    return true;
  }
  game.feedback = {
    kind: 'good',
    text: `"${next.toUpperCase()}" — a real word! +${points} points.`,
    points,
  };
  return true;
}

/** Step one snip back, refunding its points. Never leaves the round's start word. */
export function undo(game) {
  const round = game.round;
  if (game.screen !== SCREEN_PLAY || round.status !== 'playing') return false;
  if (round.chain.length <= 1) {
    game.feedback = { kind: 'info', text: 'Nothing to undo — this is the round\'s opening word.' };
    return false;
  }
  const refund = round.snipPoints.pop();
  round.roundPoints -= refund;
  round.word = round.chain.pop();
  round.cuttings.pop();
  round.streak = Math.max(0, round.streak - 1);
  game.shakeIndex = -1;
  game.hintIndex = -1;
  game.feedback = { kind: 'info', text: `Back to "${round.word.toUpperCase()}" — ${refund} points refunded.` };
  return true;
}

/** Spend the round's hint: highlight the letter whose snip keeps the best chain. */
export function hint(game) {
  const round = game.round;
  if (game.screen !== SCREEN_PLAY || round.status !== 'playing') return false;
  if (round.hintsLeft <= 0) {
    game.feedback = { kind: 'info', text: 'No hints left this round.' };
    return false;
  }
  const cut = bestCut(round.word);
  if (cut === null) {
    game.feedback = { kind: 'info', text: 'No way down from here — undo and try another cut.' };
    return false;
  }
  round.hintsLeft -= 1;
  game.hintIndex = cut.index;
  game.selected = cut.index;
  game.feedback = {
    kind: 'hint',
    text: `Hint: snipping "${round.word[cut.index].toUpperCase()}" leaves "${cut.next.toUpperCase()}" — and a way down from there.`,
  };
  return true;
}

/** Deal the round again from its opening word, keeping the game's total score. */
export function restartRound(game) {
  game.round = newRound(game.starters[game.roundIndex]);
  game.selected = -1;
  game.hintIndex = -1;
  game.shakeIndex = -1;
  game.feedback = { kind: 'info', text: `Round ${game.roundIndex + 1} again: slim ${game.round.word.toUpperCase()} down to ${TARGET_LENGTH} letters.` };
}

/** Advance after a finished round: next round, or the game-over screen. */
export function nextRound(game) {
  if (game.screen !== SCREEN_ROUND_END) return;
  game.roundIndex += 1;
  if (game.roundIndex >= ROUNDS_PER_GAME) {
    game.screen = SCREEN_GAME_OVER;
    game.over = true;
    return;
  }
  game.round = newRound(game.starters[game.roundIndex]);
  game.screen = SCREEN_PLAY;
  game.selected = -1;
  game.hintIndex = -1;
  game.shakeIndex = -1;
  game.feedback = { kind: 'info', text: `Round ${game.roundIndex + 1} of ${ROUNDS_PER_GAME}: slim ${game.round.word.toUpperCase()} down to ${TARGET_LENGTH} letters.` };
}

function winRound(game) {
  const round = game.round;
  round.status = 'won';
  round.speedBonus = round.secondsLeft >= SCORE_FAST_SECONDS_LEFT
    ? SCORE_FAST
    : round.secondsLeft >= SCORE_MEDIUM_SECONDS_LEFT ? SCORE_MEDIUM : 0;
  round.roundPoints += SCORE_ROUND + round.speedBonus;
  game.totalScore += round.roundPoints;
  game.roundsWon += 1;
  game.roundResults.push('won');
  if (round.roundPoints > game.bestRoundPoints) {
    game.bestRoundPoints = round.roundPoints;
    game.bestChain = [...round.chain];
  }
  game.screen = SCREEN_ROUND_END;
  game.feedback = {
    kind: 'good',
    text: `"${round.word.toUpperCase()}" — three letters, round slimmed! +${SCORE_ROUND} round bonus.`,
  };
}

function loseRound(game, reason) {
  const round = game.round;
  if (round.status !== 'playing') return;
  round.status = 'lost';
  game.roundResults.push('lost');
  game.screen = SCREEN_ROUND_END;
  game.feedback = { kind: 'bad', text: `${reason} The word stayed at "${round.word.toUpperCase()}".` };
}

/** The example chain the how-to screen shows, worked out live from the dictionary. */
export function exampleChain() {
  for (const word of ['planets', 'healthy', 'drivers', 'started', 'bridges']) {
    if (!isWord(word)) continue;
    const cut = bestCut(word);
    if (cut !== null && canReachTarget(word)) return cut.chain;
  }
  return ['planets', 'plants', 'plant', 'plan', 'pan'];
}
