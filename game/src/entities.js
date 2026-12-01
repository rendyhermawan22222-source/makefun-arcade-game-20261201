// The reef's creatures. Every entity is a plain object: a kind, a position, a
// velocity, a radius. The world steps them; the renderer draws them. Plankton
// scores, hazards end runs, power-ups are the reef's only mercy — and THE MAW,
// the Anglerfish Matriarch of the Trench, hunts in four readable states.
import { GRAZE, HAZARD, PLANKTON, POWERUP, VIEW } from './config.js';

export const KIND_PLANKTON = 'plankton';
export const KIND_GOLDEN = 'golden';
export const KIND_URCHIN = 'urchin';
export const KIND_JELLY = 'jelly';
export const KIND_EEL = 'eel';
export const KIND_MAW = 'maw';
export const KIND_POWER = 'power';
export const POWER_SHIELD = 'shield';
export const POWER_MAGNET = 'magnet';
export const POWER_INK = 'ink';

// THE MAW's states, drawn on screen above her so the player can read the hunt.
export const MAW_LURK = 'LURK';
export const MAW_LURE = 'LURE';
export const MAW_CHARGE = 'CHARGE';
export const MAW_STUNNED = 'STUNNED';

export function makePlankton(rng, x, y, golden = false) {
  return {
    kind: golden ? KIND_GOLDEN : KIND_PLANKTON,
    x: x ?? rng.range(40, VIEW.width - 40),
    y: y ?? rng.range(72, VIEW.height - 48),
    vx: rng.range(-16, 16),
    vy: rng.range(-11, 11),
    radius: golden ? PLANKTON.radius + 3 : PLANKTON.radius,
    phase: rng.range(0, Math.PI * 2),
    eaten: false,
  };
}

export function makeUrchin(rng, x, y) {
  return {
    kind: KIND_URCHIN,
    x: x ?? rng.range(60, VIEW.width - 60),
    y: y ?? rng.range(92, VIEW.height - 60),
    vx: 0, vy: 0,
    radius: HAZARD.urchinRadius,
    phase: rng.range(0, Math.PI * 2),
    grazed: false,
  };
}

export function makeJelly(rng, x, y) {
  const angle = rng.range(0, Math.PI * 2);
  const speed = rng.range(20, 36);
  return {
    kind: KIND_JELLY,
    x: x ?? rng.range(60, VIEW.width - 60),
    y: y ?? rng.range(92, VIEW.height - 60),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: HAZARD.jellyRadius,
    phase: rng.range(0, Math.PI * 2),
    grazed: false,
  };
}

export function makeEel(rng, x, y) {
  return {
    kind: KIND_EEL,
    x: x ?? rng.range(80, VIEW.width - 80),
    y: y ?? rng.range(100, VIEW.height - 80),
    vx: 0, vy: 0,
    radius: HAZARD.eelRadius,
    phase: rng.range(0, Math.PI * 2),
    grazed: false,
    trail: [],
  };
}

// THE MAW enters from the left edge and hunts in states: LURK (drifts in),
// LURE (her lantern pulses and pulls the fish toward her), CHARGE (a telegraphed
// rush at the player) and STUNNED (she missed, slammed the reef wall and lies
// dazed — graze her then for a fat bonus).
export function makeMaw(rng) {
  return {
    kind: KIND_MAW,
    x: -140,
    y: rng.range(150, VIEW.height - 150),
    vx: 130, vy: 0,
    radius: HAZARD.mawRadius,
    phase: 0,
    grazed: false,
    trail: [],
    mawState: MAW_LURK,
    mawTimer: HAZARD.mawLurkSeconds,
    chargeDir: { x: 1, y: 0 },
  };
}

export function makePowerup(rng, power) {
  return {
    kind: KIND_POWER,
    power,
    x: rng.range(60, VIEW.width - 60),
    y: rng.range(92, VIEW.height - 60),
    vx: 0, vy: 9,
    radius: POWERUP.radius,
    phase: rng.range(0, Math.PI * 2),
  };
}

export function makeParticle(rng, x, y, color, speed, life) {
  const angle = rng.range(0, Math.PI * 2);
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color, life, maxLife: life,
    radius: 2 + rng.range(0, 2.5),
  };
}

export function makePopup(x, y, text, color) {
  return { x, y, text, color, life: 1.0, maxLife: 1.0 };
}

/** True when two circles touch — the reef's only collision test. */
export function circlesHit(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.radius + b.radius;
  return dx * dx + dy * dy < r * r;
}

/** True when the player passes close to a hazard without touching it: a graze.
 * Grazing pays points AND charges the Surge meter — the reef rewards nerve. */
export function circlesGraze(player, hazard) {
  const dx = player.x - hazard.x;
  const dy = player.y - hazard.y;
  const near = player.radius + hazard.radius + GRAZE.radius;
  const touch = player.radius + hazard.radius;
  const d2 = dx * dx + dy * dy;
  return d2 < near * near && d2 >= touch * touch;
}
