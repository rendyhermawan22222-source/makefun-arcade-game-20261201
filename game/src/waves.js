// Wave patterns: each wave is a readable formation, not a random scatter, so
// the player can learn it and the reef can escalate it. Wave 1 is an urchin ring
// with a gap around a plankton feast; later waves add jelly drifts, eel packs
// and a rotating trench current; every fifth wave THE MAW comes hunting, and
// every wave hides one golden plankton worth five times a normal one.
import { CURRENTS, POWERUP, VIEW, WAVES } from './config.js';
import {
  makeEel, makeJelly, makeMaw, makePlankton, makePowerup, makeUrchin,
  POWER_INK, POWER_MAGNET, POWER_SHIELD,
} from './entities.js';

/** How many plankton the wave asks the player to eat before it advances. */
export function waveQuota(wave) {
  return 8 + 2 * wave;
}

/** The trench current for a wave: it rotates through the compass each wave. */
export function waveCurrent(wave) {
  return CURRENTS[(wave - 1) % CURRENTS.length];
}

/** Spawn one wave's formation into `hazards` and `food`. */
export function spawnWave(rng, wave, hazards, food) {
  const urchins = WAVES.urchinsBase + Math.floor(wave / 2);
  const jellies = WAVES.jelliesBase + Math.floor((wave - 1) / 2);
  const eels = Math.max(0, Math.floor((wave - 2) / 2));
  const cx = VIEW.width / 2;
  const cy = VIEW.height / 2 + 20;

  // An urchin ring around the centre with one gap to slip through.
  const gap = rng.range(0, Math.PI * 2);
  for (let i = 0; i < urchins; i += 1) {
    const a = (i / urchins) * Math.PI * 2;
    const around = ((a - gap + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(around) < 0.55) continue;
    hazards.push(makeUrchin(rng, cx + Math.cos(a) * 200, cy + Math.sin(a) * 135));
  }
  // Jelly drift: a staggered column that pulses across the reef.
  for (let i = 0; i < jellies; i += 1) {
    hazards.push(makeJelly(rng, rng.range(90, VIEW.width - 90), 120 + i * 85));
  }
  // Eel pack: hunters that start at the edges and close in.
  for (let i = 0; i < eels; i += 1) {
    const left = i % 2 === 0;
    hazards.push(makeEel(rng, left ? 60 : VIEW.width - 60, rng.range(120, VIEW.height - 120)));
  }
  // Every fifth wave THE MAW hunts, trailing a line of plankton in her wake.
  if (wave % WAVES.bossEvery === 0) {
    const maw = makeMaw(rng);
    hazards.push(maw);
    for (let i = 0; i < 6; i += 1) {
      food.push(makePlankton(rng, 130 + i * 120, maw.y + (i % 2 === 0 ? -75 : 75)));
    }
  }
  // The feast: a scattered field the wave's quota is eaten from, plus one
  // golden plankton hiding in it.
  const feast = waveQuota(wave) + 6;
  for (let i = 0; i < feast; i += 1) food.push(makePlankton(rng));
  food.push(makePlankton(rng, undefined, undefined, true));
  // A power-up every second wave, cycling shield, magnet, ink.
  if (wave % POWERUP.dropEveryWave === 0) {
    const powers = [POWER_SHIELD, POWER_MAGNET, POWER_INK];
    hazards.push(makePowerup(rng, powers[Math.floor(wave / 2) % powers.length]));
  }
}
