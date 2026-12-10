// Boot and the one loop: input is read every keypress, each one a turn, and the
// renderer paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the pass. ?shot=start|play|return|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, PLAYER } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GATE, EVENT_HIT, EVENT_KILL, EVENT_OBJECTIVE, EVENT_OVER, EVENT_PICKUP, EVENT_STIR, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_WAIT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let best = readBest();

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

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  best = Math.max(best, scene.best);
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function announce() {
  const { state } = world;
  status.textContent = 'Region ' + (state.region + 1) + ' of 9, ' + state.quest.name +
    ', health ' + Math.max(0, state.player.hp) + ' of ' + PLAYER.maxHp +
    (state.engaged ? ', a ' + state.engaged.name + ' bars the way' : '') +
    (state.over ? (state.won ? ', quest complete' : ', the run has ended') : '');
}

function playSound(events) {
  if (events & EVENT_OVER) { audio.death(); return; }
  if (events & EVENT_WIN) { audio.win(); return; }
  if (events & EVENT_STIR) audio.stir();
  else if (events & EVENT_GATE) audio.gate();
  else if (events & EVENT_PICKUP) audio.pickup();
  else if (events & EVENT_KILL) audio.strike();
  else if (events & EVENT_HIT) audio.hurt();
  else if (events & EVENT_OBJECTIVE) audio.win();
  else audio.step();
}

function onAction(action) {
  if (action.kind === ACTION_MUTE) {
    const muted = audio.toggleMute();
    world.log('Sound ' + (muted ? 'off.' : 'on.'));
    return;
  }
  if (screen === SCREEN_TITLE) {
    if (action.kind === ACTION_CONFIRM) {
      screen = SCREEN_PLAY;
      world.state.log.push('You shoulder your pack and climb. The mountain is waiting.');
    }
    return;
  }
  if (screen === SCREEN_OVER) {
    if (action.kind === ACTION_RESTART) {
      const newSeed = Math.floor(Math.random() * 4294967296);
      world = createWorld(newSeed);
      screen = SCREEN_TITLE;
    }
    return;
  }
  if (action.kind === ACTION_PAUSE) {
    screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
    return;
  }
  if (screen === SCREEN_PAUSED) return;
  let events = 0;
  if (action.kind === ACTION_CONFIRM) return;
  if (action.kind === ACTION_RESTART) return;
  if (action.kind === ACTION_WAIT) events = world.step({ wait: true });
  else if (action.choice) events = world.step({ choice: action.choice });
  else if (action.use) events = world.step({ use: action.use });
  else if (action.move) events = world.step({ move: action.move });
  if (events !== undefined) playSound(events);
  if (world.state.over) {
    screen = SCREEN_OVER;
    if (world.state.score > best) saveBest(world.state.score);
    best = Math.max(best, world.state.score);
  }
  announce();
}

const input = createInput(onAction);
// The choice keys must own A/G/L/R while an encounter is open; the input reads this
// flag live on the action handler, so it is kept on the handler itself.
function frame() {
  onAction.choiceOpen = !!world.state.engaged && screen === SCREEN_PLAY;
  renderer.draw(world, screen, best);
  requestAnimationFrame(frame);
}

if (shot) {
  runShot(shot);
} else {
  announce();
  requestAnimationFrame(frame);
}
