// The world: one state object, one fixed step, one rule per line. The player
// swims with inertia against the wave's trench current, eats plankton to build
// a combo, grazes hazards to charge the LUMEN SURGE, dashes through danger, and
// loses a life on any touch — with a clear reason shown for every death.
// A wave ends when its plankton quota is eaten. Press F at full Surge to flash
// the reef: every hazard stunned, plankton worth double for a while.
import { GRAZE, HAZARD, PLANKTON, PLAYER, POWERUP, STEP, SURGE, VIEW } from './config.js';
import {
  circlesGraze, circlesHit,
  KIND_EEL, KIND_GOLDEN, KIND_JELLY, KIND_MAW, KIND_PLANKTON, KIND_POWER, KIND_URCHIN,
  makeParticle, makePopup, MAW_CHARGE, MAW_LURE, MAW_LURK, MAW_STUNNED,
  POWER_INK, POWER_MAGNET, POWER_SHIELD,
} from './entities.js';
import { spawnWave, waveCurrent, waveQuota } from './waves.js';

export const EVENT_NONE = 0;
export const EVENT_EAT = 1 << 0;
export const EVENT_GRAZE = 1 << 1;
export const EVENT_HIT = 1 << 2;
export const EVENT_WAVE = 1 << 3;
export const EVENT_OVER = 1 << 4;
export const EVENT_POWER = 1 << 5;
export const EVENT_SURGE = 1 << 6;

export function createWorld(rng) {
  const state = freshState();
  const world = {
    state,
    rng,
    reset() {
      Object.assign(state, freshState());
      state.wave = 1;
      state.current = waveCurrent(1);
      spawnWave(rng, 1, state.hazards, state.food);
    },
    /** Advance one fixed step. `move` is the normalised input direction, `dash`
     *  true on the frame the dash key is pressed, `surge` true on the frame F
     *  is pressed. Returns an event bitmask. */
    step(dt, move, dash, surge) {
      const s = state;
      let events = EVENT_NONE;
      s.time += dt;
      if (s.screen !== 'play') return events;
      if (s.waveBanner > 0) s.waveBanner -= dt;
      if (s.shake > 0) s.shake -= dt;
      if (s.flash > 0) s.flash -= dt;
      if (s.hitFreeze > 0) { s.hitFreeze -= dt; return events; }

      const p = s.player;
      const current = s.current;

      // Surge flash: at a full meter, F stuns every hazard and doubles
      // plankton points for a while. The reef lights up with it.
      if (surge && s.surge >= SURGE.max) {
        s.surge = 0;
        s.surgeDouble = SURGE.doubleSeconds;
        s.flash = 0.5;
        for (const h of s.hazards) {
          if (h.kind === KIND_POWER) continue;
          h.stunned = SURGE.flashStun;
          s.particles.push(makeParticle(rng, h.x, h.y, '#9dff6e', 120, 0.6));
        }
        s.popups.push(makePopup(VIEW.width / 2, 150, 'SURGE FLASH!', '#9dff6e'));
        events |= EVENT_SURGE;
        s.audio?.surge();
      }
      if (s.surgeDouble > 0) s.surgeDouble -= dt;

      // Dash: a burst toward the held direction (or the last one), with a short
      // invulnerability window and a trail of light.
      if (dash && s.dashCooldown <= 0 && (move.x !== 0 || move.y !== 0 || p.dir.x !== 0)) {
        const dir = move.x !== 0 || move.y !== 0 ? move : p.dir;
        p.vx = dir.x * PLAYER.dashSpeed;
        p.vy = dir.y * PLAYER.dashSpeed;
        p.dir = dir;
        s.dashTime = PLAYER.dashTime;
        s.dashCooldown = PLAYER.dashCooldown;
        s.invuln = Math.max(s.invuln, PLAYER.dashInvuln);
        s.audio?.dash();
      }
      if (s.dashCooldown > 0) s.dashCooldown -= dt;
      if (s.dashTime > 0) {
        s.dashTime -= dt;
        s.trail.push({ x: p.x, y: p.y, life: 0.25 });
      }
      if (s.invuln > 0) s.invuln -= dt;
      if (s.magnet > 0) s.magnet -= dt;
      if (s.ink > 0) s.ink -= dt;

      // Swim: accelerate toward the held direction, drag the rest away, and
      // let the trench current push everything a little sideways.
      const accel = s.ink > 0 ? PLAYER.accel * 0.6 : PLAYER.accel;
      p.vx += move.x * accel * dt + current.x * dt;
      p.vy += move.y * accel * dt + current.y * dt;
      const drag = Math.exp(-PLAYER.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      const speed = Math.hypot(p.vx, p.vy);
      const max = s.dashTime > 0 ? PLAYER.dashSpeed : PLAYER.maxSpeed;
      if (speed > max) { p.vx = (p.vx / speed) * max; p.vy = (p.vy / speed) * max; }
      if (speed > 20) p.dir = { x: p.vx / speed, y: p.vy / speed };
      p.x = Math.min(VIEW.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
      p.y = Math.min(VIEW.height - p.radius, Math.max(64 + p.radius, p.y + p.vy * dt));
      if (p.x === p.radius || p.x === VIEW.width - p.radius) p.vx *= -0.4;
      if (p.y === 64 + p.radius || p.y === VIEW.height - p.radius) p.vy *= -0.4;

      // Combo clock: eat again within the window or the chain resets.
      if (s.combo > 0) {
        s.comboTimer -= dt;
        if (s.comboTimer <= 0) { s.combo = 0; }
      }

      // Plankton drift, magnet pull, and eating. Golden plankton pay five
      // times; everything pays double while the Surge burns.
      for (const f of s.food) {
        if (f.eaten) continue;
        if (s.magnet > 0) {
          const dx = p.x - f.x;
          const dy = p.y - f.y;
          const d = Math.hypot(dx, dy) || 1;
          f.vx += (dx / d) * 280 * dt;
          f.vy += (dy / d) * 280 * dt;
        }
        f.x += (f.vx + current.x * 0.4) * dt;
        f.y += (f.vy + current.y * 0.4) * dt;
        if (f.x < 20 || f.x > VIEW.width - 20) f.vx *= -1;
        if (f.y < 72 || f.y > VIEW.height - 20) f.vy *= -1;
        f.phase += dt * 3;
        if (circlesHit(p, f)) {
          f.eaten = true;
          s.combo = Math.min(s.combo + 1, PLANKTON.comboMax);
          s.comboTimer = PLANKTON.comboWindow;
          const base = f.kind === KIND_GOLDEN ? PLANKTON.goldenScore : PLANKTON.baseScore;
          const gained = base * s.combo * (s.surgeDouble > 0 ? 2 : 1);
          s.score += gained;
          s.surge = Math.min(SURGE.max, s.surge + SURGE.eatCharge);
          s.eaten += 1;
          s.eatenThisWave += 1;
          s.popups.push(makePopup(f.x, f.y - 14, `+${gained}`, f.kind === KIND_GOLDEN ? '#ffd166' : '#7fe7ff'));
          for (let i = 0; i < 6; i += 1) s.particles.push(makeParticle(rng, f.x, f.y, '#7fe7ff', 90, 0.5));
          events |= EVENT_EAT;
          s.audio?.eat(s.combo);
        }
      }
      s.food = s.food.filter((f) => !f.eaten);

      // Hazards move, graze, and kill. A stunned hazard (Surge flash) hangs
      // still and harmless until it shakes off.
      for (const h of s.hazards) {
        h.phase += dt * 2;
        if (h.stunned > 0) {
          h.stunned -= dt;
          continue;
        }
        if (h.kind === KIND_JELLY) {
          h.x += h.vx * dt * (s.ink > 0 ? 0.45 : 1);
          h.y += h.vy * dt * (s.ink > 0 ? 0.45 : 1);
          if (h.x < 40 || h.x > VIEW.width - 40) h.vx *= -1;
          if (h.y < 82 || h.y > VIEW.height - 40) h.vy *= -1;
        } else if (h.kind === KIND_EEL) {
          const dx = p.x - h.x;
          const dy = p.y - h.y;
          const d = Math.hypot(dx, dy) || 1;
          const sp = HAZARD.eelSpeed * (s.ink > 0 ? 0.45 : 1);
          h.vx += (dx / d) * sp * HAZARD.eelTurn * dt;
          h.vy += (dy / d) * sp * HAZARD.eelTurn * dt;
          const hs = Math.hypot(h.vx, h.vy) || 1;
          const cap = sp * 1.6;
          h.vx = (h.vx / hs) * Math.min(hs, cap);
          h.vy = (h.vy / hs) * Math.min(hs, cap);
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.trail.push({ x: h.x, y: h.y, life: 0.3 });
          if (h.trail.length > 14) h.trail.shift();
        } else if (h.kind === KIND_MAW) {
          stepMaw(world, h, dt);
          if (h.gone) continue;
        }
        if (h.kind === KIND_POWER) {
          h.y += h.vy * dt;
          if (h.y > VIEW.height - 30) h.vy = -9;
          if (circlesHit(p, h)) {
            h.taken = true;
            if (h.power === POWER_SHIELD) { s.shield = true; s.popups.push(makePopup(p.x, p.y - 24, 'BUBBLE SHIELD', '#7fe7ff')); }
            if (h.power === POWER_MAGNET) { s.magnet = POWERUP.magnetSeconds; s.popups.push(makePopup(p.x, p.y - 24, 'MAGNET 6s', '#ffd166')); }
            if (h.power === POWER_INK) { s.ink = POWERUP.inkSeconds; s.popups.push(makePopup(p.x, p.y - 24, 'SLOW INK 5s', '#b388ff')); }
            events |= EVENT_POWER;
            s.audio?.power();
          }
          continue;
        }
        if (!h.grazed && s.invuln <= 0 && circlesGraze(p, h)) {
          h.grazed = true;
          s.grazes += 1;
          s.combo = Math.min(s.combo + 1, PLANKTON.comboMax);
          s.comboTimer = PLANKTON.comboWindow;
          const bonus = h.kind === KIND_MAW ? GRAZE.score * 4 : GRAZE.score;
          s.score += bonus;
          s.surge = Math.min(SURGE.max, s.surge + GRAZE.surge);
          s.popups.push(makePopup(p.x, p.y - 26, `GRAZE +${bonus}`, '#ff7a6b'));
          events |= EVENT_GRAZE;
          s.audio?.graze();
        }
        if (s.invuln <= 0 && circlesHit(p, h)) {
          events |= loseLife(world, h);
          if (events & EVENT_OVER) return events;
        }
      }
      s.hazards = s.hazards.filter((h) => !h.taken && !h.gone);

      // Particles and popups age out.
      for (const pt of s.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
      s.particles = s.particles.filter((pt) => pt.life > 0);
      for (const pop of s.popups) { pop.y -= 22 * dt; pop.life -= dt; }
      s.popups = s.popups.filter((pop) => pop.life > 0);
      for (const t of s.trail) t.life -= dt;
      s.trail = s.trail.filter((t) => t.life > 0);

      // Wave complete: quota eaten, hazards melt into points, next wave spawns
      // with a new current.
      if (s.eatenThisWave >= waveQuota(s.wave)) {
        let bonus = 0;
        for (const h of s.hazards) {
          if (h.kind === KIND_POWER) continue;
          bonus += 15;
          s.particles.push(makeParticle(rng, h.x, h.y, '#ffd166', 120, 0.6));
        }
        s.score += bonus;
        s.wave += 1;
        s.eatenThisWave = 0;
        s.hazards = [];
        s.food = [];
        s.current = waveCurrent(s.wave);
        spawnWave(rng, s.wave, s.hazards, s.food);
        s.waveBanner = 2.2;
        s.popups.push(makePopup(VIEW.width / 2, VIEW.height / 2 - 40, `WAVE BONUS +${bonus}`, '#ffd166'));
        events |= EVENT_WAVE;
        s.audio?.wave();
      }
      return events;
    },
  };
  return world;
}

function freshState() {
  return {
    screen: 'title',
    time: 0,
    score: 0,
    best: 0,
    lives: PLAYER.startLives,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    eaten: 0,
    grazes: 0,
    eatenThisWave: 0,
    waveBanner: 0,
    shake: 0,
    flash: 0,
    hitFreeze: 0,
    invuln: 0,
    dashTime: 0,
    dashCooldown: 0,
    shield: false,
    magnet: 0,
    ink: 0,
    surge: 0,
    surgeDouble: 0,
    current: { x: 0, y: 0, name: '' },
    deathReason: '',
    player: { x: VIEW.width / 2, y: VIEW.height / 2 + 40, vx: 0, vy: 0, dir: { x: 1, y: 0 }, radius: PLAYER.radius },
    hazards: [],
    food: [],
    particles: [],
    popups: [],
    trail: [],
    audio: null,
  };
}

/** THE MAW's hunt, one state at a time. LURK drifts in from the edge; LURE
 *  pulses her lantern and drags the player toward her jaws; CHARGE is a
 *  telegraphed rush; a charge that misses slams the reef wall and leaves her
 *  STUNNED — the only safe moment to graze her for a fat bonus. */
function stepMaw(world, h, dt) {
  const s = world.state;
  const p = s.player;
  h.mawTimer -= dt;
  if (h.mawState === MAW_LURK) {
    h.x += h.vx * dt;
    h.y += Math.sin(s.time * 1.3) * 24 * dt;
    if (h.mawTimer <= 0 || h.x > 130) {
      h.mawState = MAW_LURE;
      h.mawTimer = HAZARD.mawLureSeconds;
    }
  } else if (h.mawState === MAW_LURE) {
    // Her lantern pulls: the player drifts toward her unless they fight it.
    const dx = h.x - p.x;
    const dy = h.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > h.radius + 30) {
      p.vx += (dx / d) * 55 * dt;
      p.vy += (dy / d) * 55 * dt;
    }
    h.x += Math.sin(s.time * 0.8) * 12 * dt;
    if (h.mawTimer <= 0) {
      const len = Math.hypot(dx, dy) || 1;
      h.chargeDir = { x: dx / len, y: dy / len };
      h.mawState = MAW_CHARGE;
      h.mawTimer = 1.4;
      s.audio?.maw();
    }
  } else if (h.mawState === MAW_CHARGE) {
    h.x += h.chargeDir.x * HAZARD.mawChargeSpeed * dt;
    h.y += h.chargeDir.y * HAZARD.mawChargeSpeed * dt;
    h.trail.push({ x: h.x, y: h.y, life: 0.4 });
    if (h.trail.length > 22) h.trail.shift();
    const hitWall = h.x < 50 || h.x > VIEW.width - 50 || h.y < 80 || h.y > VIEW.height - 50;
    if (hitWall || h.mawTimer <= 0) {
      h.mawState = MAW_STUNNED;
      h.mawTimer = HAZARD.mawStunSeconds;
      s.shake = 0.35;
      s.popups.push(makePopup(h.x, h.y - 60, 'SHE MISSED — GRAZE HER!', '#9dff6e'));
      s.audio?.hit();
    }
  } else if (h.mawState === MAW_STUNNED) {
    if (h.mawTimer <= 0) {
      h.mawState = MAW_LURE;
      h.mawTimer = HAZARD.mawLureSeconds;
      h.grazed = false;
    }
  }
  if (h.x > VIEW.width + 180) h.gone = true;
}

/** One hit: a shield pops instead of a life; otherwise a life is lost, the
 *  player is knocked back to the centre, and the reason is named on screen. */
function loseLife(world, hazard) {
  const s = world.state;
  const names = {
    urchin: 'Spiked on an urchin!',
    jelly: 'Stung by a jellyfish!',
    eel: 'Caught by an eel!',
    maw: 'Swallowed by THE MAW!',
  };
  if (s.shield) {
    s.shield = false;
    s.invuln = 1.2;
    s.popups.push(makePopup(s.player.x, s.player.y - 26, 'SHIELD POPPED', '#7fe7ff'));
    for (let i = 0; i < 10; i += 1) s.particles.push(makeParticle(world.rng, s.player.x, s.player.y, '#7fe7ff', 140, 0.5));
    s.audio?.hit();
    return EVENT_HIT;
  }
  s.lives -= 1;
  s.combo = 0;
  s.surge = 0;
  s.shake = 0.4;
  s.hitFreeze = 0.5;
  s.invuln = PLAYER.spawnInvuln;
  s.deathReason = names[hazard.kind] ?? 'Lost in the dark!';
  s.player.x = VIEW.width / 2;
  s.player.y = VIEW.height / 2 + 40;
  s.player.vx = 0;
  s.player.vy = 0;
  for (let i = 0; i < 14; i += 1) s.particles.push(makeParticle(world.rng, s.player.x, s.player.y, '#ff7a6b', 160, 0.7));
  s.audio?.hit();
  if (s.lives <= 0) {
    s.screen = 'over';
    s.audio?.over();
    return EVENT_HIT | EVENT_OVER;
  }
  return EVENT_HIT;
}
