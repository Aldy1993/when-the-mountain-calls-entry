// Keyboard input: arrows/WASD and QEZC diagonals move one turn per keypress; when an
// encounter is open, A/G/L/R answer the choice instead of moving.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';
export const ACTION_WAIT = 'wait';

const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  KeyQ: [-1, -1], KeyE: [1, -1], KeyZ: [-1, 1], KeyC: [1, 1],
};

const CHOICES = { KeyA: 'strike', KeyG: 'guard', KeyL: 'lure', KeyR: 'retreat' };

export function createInput(onAction) {
  function handler(event) {
    if (event.repeat) return;
    const code = event.code;
    if (code === 'Enter' || code === 'NumpadEnter') { onAction({ kind: ACTION_CONFIRM }); event.preventDefault(); return; }
    if (code === 'KeyP') { onAction({ kind: ACTION_PAUSE }); return; }
    if (code === 'KeyM') { onAction({ kind: ACTION_MUTE }); return; }
    if (code === 'KeyR') { onAction({ kind: ACTION_RESTART }); return; }
    if (code === 'Period' || code === 'Space') { onAction({ kind: ACTION_WAIT }); event.preventDefault(); return; }
    if (code === 'KeyU') { onAction({ use: 'ration' }); return; }
    // The choice keys win over movement while an encounter is open: A is both "left"
    // and "strike", and the open choice must own it.
    if (onAction.choiceOpen && CHOICES[code]) {
      onAction({ choice: CHOICES[code] });
      event.preventDefault();
      return;
    }
    if (MOVES[code]) {
      onAction({ move: MOVES[code] });
      event.preventDefault();
    }
  }
  window.addEventListener('keydown', handler);
  return { detach() { window.removeEventListener('keydown', handler); } };
}
