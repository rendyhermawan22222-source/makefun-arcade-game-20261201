// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the reef. ?shot=title|play|boss|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_MUTE, ACTION_PAUSE, ACTION_SURGE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
world.state.audio = audio;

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

let best = readBest();
let screen = SCREEN_TITLE;
let last = performance.now();

function runShot(name) {
  const scene = stageShot(name, world);
  best = Math.max(best, scene.best);
  screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function frame(now) {
  const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  const input = frame.input;
  if (input.pressed(ACTION_MUTE)) {
    const muted = audio.toggleMute();
    status.textContent = muted ? 'Muted — press M to unmute.' : '';
  }
  if (screen === SCREEN_TITLE) {
    if (input.pressed(ACTION_CONFIRM) || input.pressed(ACTION_DASH)) {
      audio.unlock();
      world.reset();
      world.state.screen = 'play';
      world.state.waveBanner = 2.2;
      screen = SCREEN_PLAY;
      status.textContent = '';
    }
  } else if (screen === SCREEN_PLAY) {
    if (input.pressed(ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      status.textContent = 'Paused — press P to resume.';
    } else {
      const events = world.step(elapsed, input.move(), input.pressed(ACTION_DASH), input.pressed(ACTION_SURGE));
      if (events & EVENT_OVER) {
        screen = SCREEN_OVER;
        if (world.state.score > best) {
          best = world.state.score;
          saveBest(best);
        }
      }
      if (events & EVENT_WAVE) status.textContent = '';
    }
  } else if (screen === SCREEN_PAUSED) {
    if (input.pressed(ACTION_PAUSE) || input.pressed(ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      status.textContent = '';
    }
  } else if (screen === SCREEN_OVER) {
    if (input.pressed(ACTION_CONFIRM)) {
      audio.unlock();
      world.reset();
      world.state.screen = 'play';
      world.state.waveBanner = 2.2;
      screen = SCREEN_PLAY;
      status.textContent = '';
    }
  }
  // The title screen idles the reef behind its card; the game-over screen
  // freezes the reef at the moment of the last death.
  if (screen === SCREEN_TITLE) world.step(elapsed, { x: 0, y: 0 }, false, false);
  renderer.draw(world.state, screen, best);
  requestAnimationFrame(frame);
}

frame.input = createInput(canvas);

if (shot !== null) {
  world.state.audio = null;
  runShot(shot);
} else {
  world.reset();
  world.state.screen = 'title';
  requestAnimationFrame(frame);
}
