// Screenshot scenes behind ?shot=title|play|boss|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (swim toward the nearest plankton, steer away from hazards
// inside a danger radius, dash when cornered, flash the Surge the moment it is
// full), so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { STEP, SURGE, VIEW } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const PLAY_SECONDS = 26;
const BOSS_SECONDS = 7;
const END_LIMIT_SECONDS = 600;

/** The autopilot's move: toward the nearest plankton, pushed away from hazards. */
function autopilotMove(state) {
  const p = state.player;
  let tx = 0;
  let ty = 0;
  let nearest = null;
  let nearestD = Infinity;
  for (const f of state.food) {
    const d = (f.x - p.x) ** 2 + (f.y - p.y) ** 2;
    if (d < nearestD) { nearestD = d; nearest = f; }
  }
  if (nearest !== null) {
    const len = Math.sqrt(nearestD) || 1;
    tx += (nearest.x - p.x) / len;
    ty += (nearest.y - p.y) / len;
  }
  for (const h of state.hazards) {
    if (h.kind === 'power') continue;
    const dx = p.x - h.x;
    const dy = p.y - h.y;
    const d = Math.hypot(dx, dy) || 1;
    // THE MAW's pull is fought harder than a normal hazard is avoided.
    const danger = h.kind === 'maw' ? h.radius + 120 : h.radius + 70;
    if (d < danger) {
      const push = ((danger - d) / danger) * (h.kind === 'maw' ? 3.4 : 2.2);
      tx += (dx / d) * push;
      ty += (dy / d) * push;
    }
  }
  // Stay inside the reef.
  if (p.x < 90) tx += 1;
  if (p.x > VIEW.width - 90) tx -= 1;
  if (p.y < 130) ty += 1;
  if (p.y > VIEW.height - 90) ty -= 1;
  const len = Math.hypot(tx, ty);
  return len === 0 ? { x: 0, y: 0 } : { x: tx / len, y: ty / len };
}

/** Dash when a hazard is close and ahead of the fish. */
function autopilotDash(state) {
  const p = state.player;
  for (const h of state.hazards) {
    if (h.kind === 'power') continue;
    const d = Math.hypot(p.x - h.x, p.y - h.y);
    if (d < h.radius + 46) return true;
  }
  return false;
}

/** The nearest plankton only — the reckless pilot for the end scene. */
function recklessMove(state) {
  const p = state.player;
  let nearest = null;
  let nearestD = Infinity;
  for (const f of state.food) {
    const d = (f.x - p.x) ** 2 + (f.y - p.y) ** 2;
    if (d < nearestD) { nearestD = d; nearest = f; }
  }
  if (nearest === null) return { x: 0, y: 0 };
  const dx = nearest.x - p.x;
  const dy = nearest.y - p.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. title: the reef idles behind the title card. play: a
 * mid-wave-2 reef, combo running, Surge meter climbing. boss: wave 5, THE MAW
 * hunting. end: the autopilot plays badly until the reef takes its last life.
 */
export function stageShot(name, world) {
  const state = world.state;
  state.audio = null;
  world.reset();
  if (name === 'title') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, false);
    state.screen = 'title';
    return { screen: SCREEN_TITLE, best: 0 };
  }
  state.screen = 'play';
  if (name === 'boss') {
    // Fast-forward to wave 5: eat each wave's quota instantly by clearing food.
    for (let w = 1; w < 5; w += 1) {
      state.eatenThisWave = 999;
      world.step(STEP, { x: 0, y: 0 }, false, false);
    }
    for (let i = 0; i < BOSS_SECONDS / STEP; i += 1) {
      const surge = state.surge >= SURGE.max;
      world.step(STEP, autopilotMove(state), autopilotDash(state), surge);
      if (state.screen === 'over') break;
    }
    return { screen: state.screen === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const reckless = name === 'end';
  for (let i = 0; i < limit / STEP; i += 1) {
    const move = reckless ? recklessMove(state) : autopilotMove(state);
    const surge = !reckless && state.surge >= SURGE.max;
    if (world.step(STEP, move, reckless ? false : autopilotDash(state), surge) & EVENT_OVER) break;
  }
  const over = state.screen === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
