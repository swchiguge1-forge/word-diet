// The screenshot scenes behind ?shot=howto|play|oops|end. Each one plays the real rules
// forward from a fresh game, steered by the same best-cut search the hint button uses,
// so the frame is what a short game really looks like and the same seed always gives
// the same frame.

import { bestCut, isWord, listStarters, snipLetter } from './dictionary.js';
import {
  nextRound, showHowto, snip, startGame,
} from './game.js';

/** The first starter that has both a good cut and a bad cut to show off. */
function starterWithBothCuts() {
  for (const word of listStarters()) {
    let good = false;
    let bad = false;
    for (let i = 0; i < word.length; i += 1) {
      if (isWord(snipLetter(word, i))) good = true;
      else bad = true;
    }
    if (good && bad) return word;
  }
  return listStarters()[0];
}

/** Set `game` to the named scene and return the best-score line it should show. */
export function stageShot(name, game) {
  if (name === 'play') {
    startGame(game);
    for (let step = 0; step < 2; step += 1) {
      const cut = bestCut(game.round.word);
      if (cut === null) break;
      snip(game, cut.index);
    }
    // Mid-round, most of the clock still there: the frame reads as a game in progress.
    game.round.secondsLeft = 61;
    game.selected = 1;
    return { value: 0, isNewBest: false };
  }
  if (name === 'oops') {
    game.starters[0] = starterWithBothCuts();
    startGame(game);
    const good = bestCut(game.round.word);
    if (good !== null) snip(game, good.index);
    for (let i = 0; i < game.round.word.length; i += 1) {
      if (!isWord(snipLetter(game.round.word, i))) {
        snip(game, i);
        break;
      }
    }
    game.round.secondsLeft = 74;
    return { value: 0, isNewBest: false };
  }
  if (name === 'end') {
    startGame(game);
    for (let round = 0; round < 5; round += 1) {
      for (let step = 0; step < 10; step += 1) {
        if (game.round.status !== 'playing') break;
        const cut = bestCut(game.round.word);
        if (cut === null) break;
        snip(game, cut.index);
      }
      nextRound(game);
    }
    // A first-ever game on a fresh machine: the total is, honestly, a new best.
    return { value: game.totalScore, isNewBest: true };
  }
  // 'howto' and anything else: the how-to-play screen.
  showHowto(game);
  return { value: 0, isNewBest: false };
}
