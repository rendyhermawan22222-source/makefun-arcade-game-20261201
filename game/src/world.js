// LUMEN REEF — the simulation.
//
// One world, stepped in fixed 1/60 s slices: the loop hands this file real
// frame time and it catches up a slice at a time, so the reef plays the same
// on any machine and the same seed always replays the same game. The title
// screen idles the reef behind its card; play is the real game; game over
// freezes it where the last life went out.
//
// What the world keeps, in plain sight for the renderer and the screenshot
// driver: score, wave, lives, combo, the Surge meter, the trench current,
// the lanternfish, the motes, the threats, and the little popups and sparks.
import { GRAZE, HAZARD, PLANKTON, PLAYER, POWERUP, STEP, SURGE, VIEW } from './config.js';
import { gap2, clampMote, makeMote, makeSwimmer, pushWithCurrent } from './entities.js';
import { currentFor, dealWave, mawWave, quotaFor } from './waves.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE = 2;

const TELEGRAPH_SECONDS = 0.55;
const CHARGE_LIMIT = 1.8;
const MAGNET_REACH = 170;
const MAGNET_PULL = 260;
const LURE_REACH = 420;
const LURE_PULL = 70;
const MAW_GRAZE_BONUS = 100;

/** The whole reef, fresh and empty; reset() fills it in. */
function freshState(rng) {
  return {
    audio: null,
    screen: 'title',
    rng,
    time: 0,
    acc: 0,
    score: 0,
    wave: 1,
    lives: PLAYER.startLives,
    combo: 1,
    comboLeft: 0,
    surge: 0,
    flashLeft: 0,
    doubleLeft: 0,
    magnetLeft: 0,
    inkLeft: 0,
    eatenThisWave: 0,
    totalEaten: 0,
    grazes: 0,
    waveBanner: 0,
    bannerText: '',
    current: currentFor(1),
    player: makeSwimmer(),
    food: [],
    hazards: [],
    floaters: [],
    particles: [],
  };
}

export function createWorld(rng) {
  const state = freshState(rng);

  function cue(name) {
    const audio = state.audio;
    if (audio !== null && audio !== undefined && typeof audio.cue === 'function') audio.cue(name);
  }

  function floater(x, y, text) {
    state.floaters.push({ x, y, text, life: 0.9 });
    if (state.floaters.length > 12) state.floaters.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = state.rng.range(0, Math.PI * 2);
      const push = state.rng.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * push,
        vy: Math.sin(angle) * push,
        life: state.rng.range(0.3, 0.7),
        span: 0.7,
        color,
        size: state.rng.range(2, 4.5),
      });
    }
    if (state.particles.length > 160) state.particles.splice(0, state.particles.length - 160);
  }

  /** Double points while the Surge's afterglow lasts, otherwise single. */
  function doubleMult() {
    return state.doubleLeft > 0 ? 2 : 1;
  }

  /** Deal the wave's field and raise its banner. */
  function openWave(wave) {
    const dealt = dealWave(wave, state.rng, state.player.x, state.player.y);
    state.food = dealt.motes;
    state.hazards = dealt.threats;
    state.current = currentFor(wave);
    state.waveBanner = 2.2;
    state.bannerText = mawWave(wave) ? `WAVE ${wave} — THE MAW` : `WAVE ${wave}`;
  }

  /** Fresh reef, wave one, three lives. Keeps the audio hook in place. */
  function reset() {
    const audio = state.audio;
    const kept = freshState(state.rng);
    for (const key of Object.keys(kept)) state[key] = kept[key];
    state.audio = audio;
    state.player = makeSwimmer();
    openWave(1);
    state.waveBanner = 0;
    state.bannerText = '';
  }

  /** F: the reef flashes white, every threat freezes, points double. */
  function flashSurge() {
    state.surge = 0;
    state.flashLeft = SURGE.flashStun;
    state.doubleLeft = SURGE.doubleSeconds;
    for (const threat of state.hazards) threat.stun = SURGE.flashStun;
    burst(state.player.x, state.player.y, '#9dff6e', 26, 260);
    floater(state.player.x, state.player.y - 30, 'LUMEN SURGE!');
    cue('surge');
  }

  /** Space / click: a short burst of speed and a blink of safety. */
  function startDash(move) {
    const p = state.player;
    let dx = move.x;
    let dy = move.y;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(p.heading);
      dy = Math.sin(p.heading);
    }
    const len = Math.hypot(dx, dy) || 1;
    p.dashX = dx / len;
    p.dashY = dy / len;
    p.dashing = PLAYER.dashTime;
    p.dashWait = PLAYER.dashCooldown;
    p.safe = Math.max(p.safe, PLAYER.dashInvuln);
    burst(p.x, p.y, '#7fe7ff', 10, 180);
    cue('dash');
  }

  /** Eat one mote: score by combo, charge the Surge, count the wave. */
  function eatMote(index) {
    const mote = state.food[index];
    const worth = (mote.golden ? PLANKTON.goldenScore : PLANKTON.baseScore) * state.combo * doubleMult();
    state.score += worth;
    state.surge = Math.min(SURGE.max, state.surge + SURGE.eatCharge);
    state.combo = Math.min(state.combo + 1, PLANKTON.comboMax);
    state.comboLeft = PLANKTON.comboWindow;
    state.eatenThisWave += 1;
    state.totalEaten += 1;
    burst(mote.x, mote.y, mote.golden ? '#ffd166' : '#7fe7ff', mote.golden ? 14 : 6, 120);
    floater(mote.x, mote.y - 14, mote.golden ? `+${worth} GOLDEN` : `+${worth}`);
    cue(mote.golden ? 'gold' : 'eat');
    state.food.splice(index, 1);
  }

  /** The wave's quota is eaten: bonus, next wave, fresh field. */
  function clearWave() {
    const bonus = 25 * state.wave;
    state.score += bonus;
    state.wave += 1;
    state.eatenThisWave = 0;
    openWave(state.wave);
    floater(state.player.x, state.player.y - 34, `WAVE CLEAR +${bonus}`);
    cue('wave');
    return EVENT_WAVE;
  }

  /** Touching a live threat: lose a life, or end the run. */
  function loseLife() {
    const p = state.player;
    state.lives -= 1;
    state.combo = 1;
    state.comboLeft = 0;
    burst(p.x, p.y, '#ff7a6b', 30, 300);
    if (state.lives <= 0) {
      state.screen = 'over';
      cue('over');
      return EVENT_OVER;
    }
    p.x = VIEW.width / 2;
    p.y = VIEW.height * 0.62;
    p.vx = 0;
    p.vy = 0;
    p.safe = PLAYER.spawnInvuln;
    cue('hurt');
    return 0;
  }

  /** THE MAW's clock: lurk, lure, telegraph, charge, stunned, lurk again. */
  function mawTick(maw, dt) {
    const p = state.player;
    if (maw.stun > 0) {
      maw.stun -= dt;
      return;
    }
    maw.clock -= dt;
    if (maw.phase === 'lurk') {
      if (maw.clock <= 0) {
        maw.phase = 'lure';
        maw.clock = HAZARD.mawLureSeconds;
      }
      return;
    }
    if (maw.phase === 'lure') {
      const dx = p.x - maw.x;
      const dy = p.y - maw.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < LURE_REACH) {
        p.x += (dx / d) * LURE_PULL * dt;
        p.y += (dy / d) * LURE_PULL * dt;
      }
      maw.x += (dx / d) * 34 * dt;
      maw.y += (dy / d) * 34 * dt;
      if (maw.clock <= 0) {
        maw.phase = 'telegraph';
        maw.clock = TELEGRAPH_SECONDS;
      }
      return;
    }
    if (maw.phase === 'telegraph') {
      maw.aimX = p.x;
      maw.aimY = p.y;
      if (maw.clock <= 0) {
        const dx = maw.aimX - maw.x;
        const dy = maw.aimY - maw.y;
        const d = Math.hypot(dx, dy) || 1;
        maw.vx = (dx / d) * HAZARD.mawChargeSpeed;
        maw.vy = (dy / d) * HAZARD.mawChargeSpeed;
        maw.phase = 'charge';
        maw.clock = CHARGE_LIMIT;
      }
      return;
    }
    if (maw.phase === 'charge') {
      maw.x += maw.vx * dt;
      maw.y += maw.vy * dt;
      const hitWall = maw.x < maw.radius || maw.x > VIEW.width - maw.radius
        || maw.y < maw.radius || maw.y > VIEW.height - maw.radius;
      if (hitWall || maw.clock <= 0) {
        maw.x = Math.min(Math.max(maw.x, maw.radius), VIEW.width - maw.radius);
        maw.y = Math.min(Math.max(maw.y, maw.radius), VIEW.height - maw.radius);
        maw.vx = 0;
        maw.vy = 0;
        if (hitWall) {
          maw.phase = 'stunned';
          maw.clock = HAZARD.mawStunSeconds;
          maw.grazed = false;
          burst(maw.x, maw.y, '#ff5d8f', 22, 240);
        } else {
          maw.phase = 'lurk';
          maw.clock = HAZARD.mawLurkSeconds;
          const edge = state.rng.int(0, 3);
          if (edge === 0) { maw.x = state.rng.range(140, VIEW.width - 140); maw.y = maw.radius + 8; }
          else if (edge === 1) { maw.x = state.rng.range(140, VIEW.width - 140); maw.y = VIEW.height - maw.radius - 8; }
          else if (edge === 2) { maw.x = maw.radius + 8; maw.y = state.rng.range(140, VIEW.height - 140); }
          else { maw.x = VIEW.width - maw.radius - 8; maw.y = state.rng.range(140, VIEW.height - 140); }
        }
      }
      return;
    }
    if (maw.phase === 'stunned' && maw.clock <= 0) {
      maw.phase = 'lurk';
      maw.clock = HAZARD.mawLurkSeconds;
    }
  }

  /** One threat's movement for a slice, by kind. */
  function threatTick(threat, dt) {
    if (threat.stun > 0) {
      threat.stun -= dt;
      pushWithCurrent(threat, state.current, dt, 0.4);
      return;
    }
    if (threat.kind === 'maw') {
      mawTick(threat, dt);
      return;
    }
    if (threat.kind === 'eel') {
      const p = state.player;
      const want = Math.atan2(p.y - threat.y, p.x - threat.x);
      let turn = want - threat.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      const step = Math.max(-HAZARD.eelTurn * dt, Math.min(HAZARD.eelTurn * dt, turn));
      threat.heading += state.inkLeft > 0 ? 0 : step;
      threat.x += Math.cos(threat.heading) * HAZARD.eelSpeed * dt;
      threat.y += Math.sin(threat.heading) * HAZARD.eelSpeed * dt;
      if (threat.x < threat.radius || threat.x > VIEW.width - threat.radius
        || threat.y < threat.radius || threat.y > VIEW.height - threat.radius) {
        threat.heading = Math.atan2(VIEW.height / 2 - threat.y, VIEW.width / 2 - threat.x);
      }
    } else if (threat.kind === 'jelly') {
      threat.x += threat.vx * dt;
      threat.y += threat.vy * dt;
      if (threat.x < threat.radius || threat.x > VIEW.width - threat.radius) threat.vx *= -1;
      if (threat.y < threat.radius || threat.y > VIEW.height - threat.radius) threat.vy *= -1;
    }
    pushWithCurrent(threat, state.current, dt, threat.kind === 'urchin' ? 0.6 : 1);
    threat.x = Math.min(Math.max(threat.x, threat.radius), VIEW.width - threat.radius);
    threat.y = Math.min(Math.max(threat.y, threat.radius), VIEW.height - threat.radius);
    threat.phase += dt;
  }

  /** The reef behind the title card: everything drifts, nothing bites. */
  function ambientTick(dt) {
    state.time += dt;
    for (const mote of state.food) {
      pushWithCurrent(mote, state.current, dt, 0.5);
      mote.twinkle += dt;
      clampMote(mote);
    }
    for (const threat of state.hazards) threatTick(threat, dt);
    const p = state.player;
    const angle = state.time * 0.25;
    p.x = VIEW.width / 2 + Math.cos(angle) * 120;
    p.y = VIEW.height * 0.55 + Math.sin(angle * 1.7) * 46;
    p.heading = Math.atan2(Math.cos(angle * 1.7) * 46 * 1.7 * 0.25, -Math.sin(angle) * 120 * 0.25);
    p.wiggle += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    tickFx(dt);
  }

  /** Sparks and popups age out. */
  function tickFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const spark = state.particles[i];
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
      if (spark.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const note = state.floaters[i];
      note.y -= 30 * dt;
      note.life -= dt;
      if (note.life <= 0) state.floaters.splice(i, 1);
    }
  }

  /** One fixed slice of the real game. */
  function playTick(dt, move, dash, surgePress) {
    let events = 0;
    state.time += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.comboLeft > 0) {
      state.comboLeft -= dt;
      if (state.comboLeft <= 0) state.combo = 1;
    }
    if (state.flashLeft > 0) state.flashLeft -= dt;
    if (state.doubleLeft > 0) state.doubleLeft -= dt;
    if (state.magnetLeft > 0) state.magnetLeft -= dt;
    if (state.inkLeft > 0) state.inkLeft -= dt;

    const p = state.player;
    if (p.safe > 0) p.safe -= dt;
    if (p.dashWait > 0) p.dashWait -= dt;
    if (surgePress && state.surge >= SURGE.max) flashSurge();
    if (dash && p.dashWait <= 0) startDash(move);

    for (const threat of state.hazards) threatTick(threat, dt);

    if (p.dashing > 0) {
      p.dashing -= dt;
      p.vx = p.dashX * PLAYER.dashSpeed;
      p.vy = p.dashY * PLAYER.dashSpeed;
    } else {
      p.vx += move.x * PLAYER.accel * dt;
      p.vy += move.y * PLAYER.accel * dt;
      const drag = Math.exp(-PLAYER.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.maxSpeed) {
        p.vx = (p.vx / speed) * PLAYER.maxSpeed;
        p.vy = (p.vy / speed) * PLAYER.maxSpeed;
      }
    }
    if (Math.hypot(p.vx, p.vy) > 24) p.heading = Math.atan2(p.vy, p.vx);
    p.x += p.vx * dt + state.current.x * dt;
    p.y += p.vy * dt + state.current.y * dt;
    if (p.x < PLAYER.radius) { p.x = PLAYER.radius; p.vx = Math.max(0, p.vx); }
    if (p.x > VIEW.width - PLAYER.radius) { p.x = VIEW.width - PLAYER.radius; p.vx = Math.min(0, p.vx); }
    if (p.y < PLAYER.radius) { p.y = PLAYER.radius; p.vy = Math.max(0, p.vy); }
    if (p.y > VIEW.height - PLAYER.radius) { p.y = VIEW.height - PLAYER.radius; p.vy = Math.min(0, p.vy); }
    p.wiggle += dt * (1 + Math.hypot(p.vx, p.vy) / 160);

    for (const mote of state.food) {
      pushWithCurrent(mote, state.current, dt, 0.7);
      mote.twinkle += dt;
      clampMote(mote);
      if (state.magnetLeft > 0) {
        const dx = p.x - mote.x;
        const dy = p.y - mote.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < MAGNET_REACH) {
          mote.x += (dx / d) * MAGNET_PULL * dt;
          mote.y += (dy / d) * MAGNET_PULL * dt;
        }
      }
    }

    const eatReach = PLAYER.radius + PLANKTON.radius;
    let eatenNow = 0;
    for (let i = state.food.length - 1; i >= 0; i -= 1) {
      if (gap2(p.x, p.y, state.food[i].x, state.food[i].y) < eatReach * eatReach) {
        eatMote(i);
        eatenNow += 1;
      }
    }

    if (state.eatenThisWave >= quotaFor(state.wave)) {
      events |= clearWave();
    } else {
      // The field stays full until the wave clears, so a later wave's quota
      // — which grows past the opening field — can always be met.
      for (let k = 0; k < eatenNow; k += 1) state.food.push(makeMote(state.rng, false, p.x, p.y));
    }

    const touchReach = (threat) => PLAYER.radius + threat.radius;
    for (let i = state.hazards.length - 1; i >= 0; i -= 1) {
      const threat = state.hazards[i];
      const d = Math.hypot(p.x - threat.x, p.y - threat.y);
      if (threat.kind === 'power') {
        if (d < touchReach(threat)) {
          if (threat.sort === 'magnet') {
            state.magnetLeft = POWERUP.magnetSeconds;
            floater(p.x, p.y - 26, 'MAGNET!');
          } else {
            state.inkLeft = POWERUP.inkSeconds;
            floater(p.x, p.y - 26, 'INK CLOUD!');
          }
          burst(threat.x, threat.y, '#b388ff', 12, 140);
          cue('power');
          state.hazards.splice(i, 1);
        }
        continue;
      }
      const mawLurking = threat.kind === 'maw' && threat.phase === 'lurk';
      const mawDown = threat.kind === 'maw' && threat.phase === 'stunned';
      const grazeBand = threat.radius + GRAZE.radius;
      if (!mawLurking && threat.stun <= 0 && d < grazeBand && d > touchReach(threat)) {
        if (!threat.grazed) {
          threat.grazed = true;
          if (threat.kind === 'maw') {
            state.score += MAW_GRAZE_BONUS;
            floater(p.x, p.y - 26, `+${MAW_GRAZE_BONUS} MAW GRAZE!`);
          } else {
            const pay = GRAZE.score * doubleMult();
            state.score += pay;
            floater(p.x, p.y - 26, `+${pay} GRAZE`);
          }
          state.surge = Math.min(SURGE.max, state.surge + GRAZE.surge);
          state.grazes += 1;
          cue('graze');
        }
      } else if (d > grazeBand + 24) {
        threat.grazed = false;
      }
      if (!mawLurking && !mawDown && threat.stun <= 0 && p.safe <= 0 && state.inkLeft <= 0 && d < touchReach(threat)) {
        events |= loseLife();
        if (state.screen === 'over') break;
      }
    }

    tickFx(dt);
    return events;
  }

  /** One fixed slice, whatever screen the reef is on. */
  function tick(dt, move, dash, surgePress) {
    if (state.screen === 'title') return ambientTick(dt) ?? 0;
    if (state.screen !== 'play') return 0;
    return playTick(dt, move, dash, surgePress);
  }

  return {
    state,
    reset,
    /**
     * Advance the reef by `elapsed` seconds of real time, in fixed slices.
     * Dash and Surge are edges: they fire on the first slice only.
     */
    step(elapsed, move, dash, surgePress) {
      state.acc += Math.min(Math.max(elapsed, 0), 0.25);
      let events = 0;
      let first = true;
      while (state.acc >= STEP) {
        state.acc -= STEP;
        events |= tick(STEP, move, first && dash, first && surgePress);
        first = false;
        if (state.screen === 'over') {
          state.acc = 0;
          break;
        }
      }
      return events;
    },
  };
}
