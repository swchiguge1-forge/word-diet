// Input: clicks on the screen's buttons and tiles, and the keyboard. It knows nothing
// about the rules: every gesture becomes a named action handed to main.js, which calls
// the game and repaints. `state` answers what the keyboard needs to know right now.

/**
 * @param dispatch(action, arg) - called with 'start', 'tile', 'select', 'snipSelected',
 *   'hint', 'undo', 'restart', 'next' or 'howto'.
 * @param state() - returns { screen, wordLength, selected }.
 */
export function createInput(dispatch, state) {
  document.getElementById('screen').addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (el === null) return;
    const action = el.getAttribute('data-action');
    if (action === 'tile') dispatch('tile', Number(el.getAttribute('data-index')));
    else dispatch(action);
  });

  document.addEventListener('keydown', (event) => {
    const s = state();
    if (event.key === 'Enter' || event.key === ' ') {
      if (s.screen === 'howto' || s.screen === 'gameOver') {
        event.preventDefault();
        dispatch('start');
      } else if (s.screen === 'roundEnd') {
        event.preventDefault();
        dispatch('next');
      } else if (s.screen === 'play') {
        event.preventDefault();
        dispatch('snipSelected');
      }
      return;
    }
    if (s.screen !== 'play') return;
    if (/^[1-9]$/.test(event.key)) {
      const index = Number(event.key) - 1;
      if (index < s.wordLength) dispatch('select', index);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      dispatch('select', s.selected <= 0 ? s.wordLength - 1 : s.selected - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      dispatch('select', s.selected < 0 || s.selected >= s.wordLength - 1 ? 0 : s.selected + 1);
    } else if (event.key === 'h' || event.key === 'H') dispatch('hint');
    else if (event.key === 'u' || event.key === 'U') dispatch('undo');
    else if (event.key === 'r' || event.key === 'R') dispatch('restart');
    else if (event.key === 'Escape') dispatch('howto');
  });
}
