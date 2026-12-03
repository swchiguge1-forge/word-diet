// The numbers that shape a game of Word Diet: five rounds, a 7-letter word slimmed
// to 3 letters one snip at a time, three hearts a round, ninety seconds a round.
export const ROUNDS_PER_GAME = 5;
export const START_LENGTH = 7;
export const TARGET_LENGTH = 3;
export const HEARTS_PER_ROUND = 3;
export const ROUND_SECONDS = 90;
export const HINTS_PER_ROUND = 1;

/** Points for a good snip: 15 plus 5 per snip already in the round's streak. */
export const SCORE_SNIP_BASE = 15;
export const SCORE_SNIP_STREAK = 5;
/** Points for finishing a round, before the speed bonus. */
export const SCORE_ROUND = 50;
/** Speed bonus: finish with this many seconds left on the clock. */
export const SCORE_FAST_SECONDS_LEFT = 60;
export const SCORE_FAST = 30;
export const SCORE_MEDIUM_SECONDS_LEFT = 30;
export const SCORE_MEDIUM = 15;

/** localStorage key for the best total score. */
export const BEST_KEY = 'word-diet-best';
