// LUMEN REEF — dealing a wave.
//
// A wave is a shopping list: how many motes to eat before it clears, which
// way the trench current pushes, and what swims in it. The counts climb with
// the wave number, and every fifth wave belongs to THE MAW.
import { CURRENTS, PLANKTON, POWERUP, WAVES } from './config.js';
import { makeCharm, makeEel, makeJelly, makeMaw, makeMote, makeUrchin } from './entities.js';

/** Motes to eat before this wave clears. */
export function quotaFor(wave) {
  return PLANKTON.quotaBase + PLANKTON.quotaPerWave * (wave - 1);
}

/** The trench current for a wave: it walks the compass, one step per wave. */
export function currentFor(wave) {
  return CURRENTS[(wave - 1) % CURRENTS.length];
}

/** True on the waves where THE MAW comes hunting. */
export function mawWave(wave) {
  return wave % WAVES.bossEvery === 0;
}

/** How many of each threat a wave holds. The reef gets busier, not faster. */
export function threatCount(wave) {
  return {
    urchins: WAVES.urchinsBase + (wave - 1),
    jellies: WAVES.jelliesBase + Math.floor(wave / 2),
    eels: WAVES.eelsBase + Math.floor((wave - 1) / 2),
  };
}

/** A charm drifts in on every second wave, alternating its kind. */
export function charmFor(wave) {
  if (wave % POWERUP.dropEveryWave !== 0) return null;
  return (wave / POWERUP.dropEveryWave) % 2 === 0 ? 'magnet' : 'ink';
}

/**
 * Deal a whole wave: a field of twelve motes with exactly one golden among
 * them, the wave's threats, a charm on even waves, and THE MAW on boss
 * waves. `px`/`py` is the lanternfish, so nothing lands on her.
 */
export function dealWave(wave, rng, px, py) {
  const motes = [];
  const goldenSlot = rng.int(0, 11);
  for (let i = 0; i < 12; i += 1) motes.push(makeMote(rng, i === goldenSlot, px, py));

  const counts = threatCount(wave);
  const threats = [];
  for (let i = 0; i < counts.urchins; i += 1) threats.push(makeUrchin(rng, px, py));
  for (let i = 0; i < counts.jellies; i += 1) threats.push(makeJelly(rng, px, py));
  for (let i = 0; i < counts.eels; i += 1) threats.push(makeEel(rng, px, py));
  if (mawWave(wave)) threats.push(makeMaw(rng));
  const charm = charmFor(wave);
  if (charm !== null) threats.push(makeCharm(rng, charm, px, py));

  return { motes, threats };
}
