// LUMEN REEF — the things that swim in it.
//
// This file only knows how to *make* a creature and how to nudge one along:
// the rules that move them live in world.js, the pictures in render.js.
// Every maker takes the seeded random source so one seed always grows the
// same reef, and every creature is a plain object the world can step.
import { CURRENTS, HAZARD, PLAYER, PLANKTON, POWERUP, VIEW } from './config.js';

/** Squared distance — the reef measures everything in it, never in roots. */
export function gap2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** A point inside the reef, kept `edge` away from the walls. */
export function scatterPoint(rng, edge) {
  return {
    x: rng.range(edge, VIEW.width - edge),
    y: rng.range(edge, VIEW.height - edge),
  };
}

/**
 * A point inside the reef that stays clear of the lanternfish: used when a
 * wave is dealt so nothing spawns on top of the player.
 */
export function scatterClearOf(rng, edge, px, py, clear) {
  for (let tries = 0; tries < 12; tries += 1) {
    const spot = scatterPoint(rng, edge);
    if (gap2(spot.x, spot.y, px, py) > clear * clear) return spot;
  }
  return scatterPoint(rng, edge);
}

/** Push a drifting thing along the trench current for one step. */
export function pushWithCurrent(thing, current, dt, weight) {
  thing.x += current.x * weight * dt;
  thing.y += current.y * weight * dt;
}

/** Luma, the lanternfish: centre-bottom of the reef, facing up, still. */
export function makeSwimmer() {
  return {
    x: VIEW.width / 2,
    y: VIEW.height * 0.62,
    vx: 0,
    vy: 0,
    heading: -Math.PI / 2,
    dashing: 0,
    dashWait: 0,
    safe: PLAYER.spawnInvuln,
    wiggle: 0,
  };
}

/** One glowing plankton mote. `golden` makes it the wave's 5x prize. */
export function makeMote(rng, golden, px, py) {
  const spot = moteSpot(rng, px, py);
  return {
    x: spot.x,
    y: spot.y,
    golden,
    twinkle: rng.range(0, Math.PI * 2),
    drift: rng.range(6, 16),
  };
}

/**
 * Where the glow gathers: the mid-reef band. Motes stay inside it — clear of
 * the walls and the top of the reef — so every mote can always be reached,
 * however the current pushes it, and a wave can always be finished.
 */
const MOTE_EDGE_X = 100;
const MOTE_TOP = 140;
const MOTE_EDGE_BOTTOM = 100;

export function moteSpot(rng, px, py) {
  for (let tries = 0; tries < 12; tries += 1) {
    const spot = {
      x: rng.range(MOTE_EDGE_X, VIEW.width - MOTE_EDGE_X),
      y: rng.range(MOTE_TOP, VIEW.height - MOTE_EDGE_BOTTOM),
    };
    if (px === undefined || gap2(spot.x, spot.y, px, py) > 260 * 260) return spot;
  }
  return {
    x: rng.range(MOTE_EDGE_X, VIEW.width - MOTE_EDGE_X),
    y: rng.range(MOTE_TOP, VIEW.height - MOTE_EDGE_BOTTOM),
  };
}

/** Hold a mote inside the mid-reef band after the current has pushed it. */
export function clampMote(mote) {
  mote.x = Math.min(Math.max(mote.x, MOTE_EDGE_X), VIEW.width - MOTE_EDGE_X);
  mote.y = Math.min(Math.max(mote.y, MOTE_TOP), VIEW.height - MOTE_EDGE_BOTTOM);
}

/** A spiky urchin: it barely moves, and that is the whole threat. */
export function makeUrchin(rng, px, py) {
  const spot = scatterClearOf(rng, 60, px, py, 150);
  return {
    kind: 'urchin',
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    radius: HAZARD.urchinRadius,
    phase: rng.range(0, Math.PI * 2),
    stun: 0,
    grazed: false,
  };
}

/** A jellyfish: it pulses and wanders, slow enough to read. */
export function makeJelly(rng, px, py) {
  const spot = scatterClearOf(rng, 60, px, py, 150);
  const angle = rng.range(0, Math.PI * 2);
  return {
    kind: 'jelly',
    x: spot.x,
    y: spot.y,
    vx: Math.cos(angle) * 24,
    vy: Math.sin(angle) * 24,
    radius: HAZARD.jellyRadius,
    phase: rng.range(0, Math.PI * 2),
    stun: 0,
    grazed: false,
  };
}

/** An eel: it turns toward the lanternfish and comes to investigate. */
export function makeEel(rng, px, py) {
  const spot = scatterClearOf(rng, 60, px, py, 170);
  return {
    kind: 'eel',
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    radius: HAZARD.eelRadius,
    heading: rng.range(0, Math.PI * 2),
    phase: rng.range(0, Math.PI * 2),
    stun: 0,
    grazed: false,
  };
}

/**
 * THE MAW, anglerfish matriarch of the trench. She starts at a reef edge in
 * her LURK and works through lure, telegraph, charge and stunned on her own
 * clock, which world.js drives.
 */
export function makeMaw(rng) {
  const side = rng.int(0, 3);
  const inset = HAZARD.mawRadius + 8;
  let x;
  let y;
  if (side === 0) { x = rng.range(120, VIEW.width - 120); y = inset; }
  else if (side === 1) { x = rng.range(120, VIEW.width - 120); y = VIEW.height - inset; }
  else if (side === 2) { x = inset; y = rng.range(120, VIEW.height - 120); }
  else { x = VIEW.width - inset; y = rng.range(120, VIEW.height - 120); }
  return {
    kind: 'maw',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: HAZARD.mawRadius,
    phase: 'lurk',
    clock: HAZARD.mawLurkSeconds,
    aimX: 0,
    aimY: 0,
    stun: 0,
    grazed: false,
  };
}

/** A drifting charm: magnet pulls the glow in, ink hides the fish. */
export function makeCharm(rng, sort, px, py) {
  const spot = scatterClearOf(rng, 60, px, py, 150);
  return {
    kind: 'power',
    sort,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    radius: POWERUP.radius,
    phase: rng.range(0, Math.PI * 2),
    stun: 0,
    grazed: false,
  };
}

/** The reef's compass, for reference by the world and the renderer. */
export function currentName(index) {
  return CURRENTS[index % CURRENTS.length].name;
}
