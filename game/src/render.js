// LUMEN REEF — the painter.
//
// One canvas, one draw per frame: the water and the reef first, then the
// glow of the motes, the threats, Luma herself, and finally the HUD and the
// cards. Everything is drawn from the world state, so a screenshot of a
// staged scene is a screenshot of the real game — nothing here is faked.
//
// The decoration is placed by a tiny fixed hash, not by Math.random, so the
// reef looks the same every time the page opens.
import { COLORS, PLANKTON, PLAYER, POWERUP, SURGE, VIEW } from './config.js';
import { mawWave, quotaFor } from './waves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** A fixed 0..1 hash of an index: the reef's decoration never moves. */
function hash01(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function text(str, x, y, font, color, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function disc(x, y, r, color, alpha) {
    ctx.globalAlpha = alpha ?? 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function glowDisc(x, y, r, color, halo) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r + halo);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r + halo, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    disc(x, y, r, color, 1);
  }

  function panel(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(127,231,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /** The water, the rocks, the coral and the rising bubbles. */
  function paintWater(state) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, COLORS.deep);
    g.addColorStop(0.6, COLORS.reef);
    g.addColorStop(1, '#071a2c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Rock mounds along the floor.
    ctx.fillStyle = '#0a1c2e';
    for (let i = 0; i < 6; i += 1) {
      const x = hash01(i + 3) * VIEW.width;
      const w = 130 + hash01(i + 40) * 190;
      const h = 34 + hash01(i + 80) * 46;
      ctx.beginPath();
      ctx.ellipse(x, VIEW.height + 8, w, h, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
    // Coral fans: a few branching strokes, dim enough to stay background.
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i += 1) {
      const x = 40 + hash01(i + 11) * (VIEW.width - 80);
      const base = VIEW.height - 6;
      const tall = 42 + hash01(i + 21) * 66;
      const lean = (hash01(i + 31) - 0.5) * 60;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,122,107,0.4)' : 'rgba(179,136,255,0.4)';
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x + lean * 0.4, base - tall * 0.6, x + lean, base - tall);
      ctx.moveTo(x, base - tall * 0.45);
      ctx.quadraticCurveTo(x + lean * 0.7, base - tall * 0.75, x + lean * 1.3, base - tall * 0.9);
      ctx.stroke();
    }
    // Bubbles rising past the reef.
    for (let i = 0; i < 22; i += 1) {
      const bx = hash01(i + 51) * VIEW.width;
      const speed = 14 + hash01(i + 61) * 22;
      const by = VIEW.height - ((hash01(i + 71) * VIEW.height + state.time * speed) % (VIEW.height + 20)) + 10;
      disc(bx, by, 1.5 + hash01(i + 91) * 2.5, 'rgba(127,231,255,0.35)', 0.8);
    }
  }

  /** The trench current, drawn as chevrons drifting with it. */
  function paintCurrent(state) {
    const cur = state.current;
    if (cur.x === 0 && cur.y === 0) return;
    const angle = Math.atan2(cur.y, cur.x);
    const speed = Math.hypot(cur.x, cur.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(127,231,255,0.28)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 16; i += 1) {
      const gx = hash01(i + 101) * VIEW.width;
      const gy = hash01(i + 121) * VIEW.height;
      const slide = (state.time * speed * 0.9) % 90;
      const dx = Math.cos(angle) * slide;
      const dy = Math.sin(angle) * slide;
      let x = gx + dx;
      let y = gy + dy;
      x = ((x % VIEW.width) + VIEW.width) % VIEW.width;
      y = ((y % VIEW.height) + VIEW.height) % VIEW.height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-7, -8);
      ctx.lineTo(4, 0);
      ctx.lineTo(-7, 8);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function paintMotes(state) {
    for (const mote of state.food) {
      const shimmer = 0.75 + 0.25 * Math.sin(mote.twinkle * 2.4);
      const r = mote.golden ? PLANKTON.radius + 3 : PLANKTON.radius;
      const color = mote.golden ? COLORS.gold : COLORS.glow;
      ctx.globalAlpha = shimmer;
      glowDisc(mote.x, mote.y, r, color, mote.golden ? 22 : 13);
      ctx.globalAlpha = 1;
      if (mote.golden) {
        ctx.strokeStyle = 'rgba(255,209,102,0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mote.x, mote.y, r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function paintCharm(charm, state) {
    const bob = Math.sin(state.time * 2 + charm.phase) * 3;
    const y = charm.y + bob;
    if (charm.sort === 'magnet') {
      glowDisc(charm.x, y, 6, COLORS.violet, 14);
      ctx.strokeStyle = COLORS.violet;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(charm.x, y, POWERUP.radius, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(charm.x, y, POWERUP.radius, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      disc(charm.x, y, POWERUP.radius, 'rgba(10,16,32,0.9)', 1);
      ctx.strokeStyle = COLORS.violet;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(charm.x, y, POWERUP.radius, 0, Math.PI * 2);
      ctx.stroke();
      disc(charm.x - 3, y - 2, 3, COLORS.violet, 0.9);
      disc(charm.x + 4, y + 3, 2.5, COLORS.violet, 0.9);
    }
  }

  function paintUrchin(thing, state) {
    const r = thing.radius;
    ctx.strokeStyle = '#e8b4a0';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + thing.phase;
      ctx.beginPath();
      ctx.moveTo(thing.x + Math.cos(a) * r * 0.55, thing.y + Math.sin(a) * r * 0.55);
      ctx.lineTo(thing.x + Math.cos(a) * (r + 8), thing.y + Math.sin(a) * (r + 8));
      ctx.stroke();
    }
    disc(thing.x, thing.y, r * 0.8, '#5a2e35', 1);
    disc(thing.x - 4, thing.y - 4, 4, '#7a3a44', 1);
  }

  function paintJelly(thing, state) {
    const pulse = 1 + 0.1 * Math.sin(state.time * 3 + thing.phase);
    const r = thing.radius * pulse;
    ctx.save();
    ctx.translate(thing.x, thing.y);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#c9a7ff';
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(201,167,255,0.7)';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i += 1) {
      const sway = Math.sin(state.time * 2.4 + thing.phase + i) * 5;
      ctx.beginPath();
      ctx.moveTo(i * r * 0.32, r * 0.5);
      ctx.quadraticCurveTo(i * r * 0.32 + sway, r * 1.1, i * r * 0.32 + sway * 1.6, r * 1.5);
      ctx.stroke();
    }
    disc(0, -r * 0.2, 3, '#efe6ff', 1);
    ctx.restore();
  }

  function paintEel(thing, state) {
    const segs = 5;
    for (let i = segs - 1; i >= 0; i -= 1) {
      const back = i * 9;
      const x = thing.x - Math.cos(thing.heading) * back + Math.cos(thing.heading + Math.PI / 2) * Math.sin(state.time * 6 + thing.phase - i * 0.7) * (i * 1.4);
      const y = thing.y - Math.sin(thing.heading) * back + Math.sin(thing.heading + Math.PI / 2) * Math.sin(state.time * 6 + thing.phase - i * 0.7) * (i * 1.4);
      disc(x, y, thing.radius - i * 1.6, i === 0 ? '#3ec98f' : '#1f7a58', 1);
    }
    const ex = thing.x + Math.cos(thing.heading) * (thing.radius + 2);
    const ey = thing.y + Math.sin(thing.heading) * (thing.radius + 2);
    disc(ex, ey, 2.2, '#04101d', 1);
    disc(ex - 1, ey - 1, 1, '#eafff3', 1);
  }

  function paintMaw(maw, state) {
    const lurking = maw.phase === 'lurk';
    const stunned = maw.phase === 'stunned';
    const r = maw.radius;
    ctx.save();
    ctx.translate(maw.x, maw.y);
    if (lurking) {
      ctx.globalAlpha = 0.22;
      disc(0, 0, r, '#3a0f24', 1);
      disc(-r * 0.4, -r * 0.25, 3, COLORS.maw, 1);
      disc(r * 0.35, -r * 0.3, 3, COLORS.maw, 1);
      ctx.restore();
      return;
    }
    ctx.globalAlpha = 1;
    // Lantern stalk, pulsing while she lures.
    const lureGlow = maw.phase === 'lure' ? 0.6 + 0.4 * Math.sin(state.time * 7) : 0.5;
    ctx.strokeStyle = '#ff8fb5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5);
    ctx.quadraticCurveTo(r * 0.5, -r * 1.15, r * 0.15, -r * 1.35);
    ctx.stroke();
    glowDisc(r * 0.15, -r * 1.35, 7, '#ffd166', 12 + lureGlow * 10);
    // Body: a wide, dark anglerfish with a grinning jaw.
    ctx.fillStyle = '#4a1030';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.05, r * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c0a1e';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.42, r * 0.85, r * 0.4, 0, 0, Math.PI);
    ctx.fill();
    // Teeth.
    ctx.fillStyle = '#fff2f6';
    for (let i = -3; i <= 3; i += 1) {
      const tx = i * r * 0.2;
      ctx.beginPath();
      ctx.moveTo(tx - 4, r * 0.42);
      ctx.lineTo(tx, r * 0.42 + 11);
      ctx.lineTo(tx + 4, r * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    // Eye, following the fish.
    const dx = state.player.x - maw.x;
    const dy = state.player.y - maw.y;
    const d = Math.hypot(dx, dy) || 1;
    disc(-r * 0.35 + (dx / d) * 4, -r * 0.2 + (dy / d) * 4, 6, '#ffe9f2', 1);
    disc(-r * 0.35 + (dx / d) * 6, -r * 0.2 + (dy / d) * 6, 3, '#160409', 1);
    if (stunned) {
      ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 3; i += 1) {
        const a = state.time * 2 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * (r + 14);
        const sy = -r - 8 + Math.sin(a) * 8;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a);
        ctx.fillRect(-4, -1.5, 8, 3);
        ctx.fillRect(-1.5, -4, 3, 8);
        ctx.restore();
      }
    }
    if (maw.phase === 'telegraph') {
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = 'rgba(255,93,143,0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(maw.x, maw.y);
      ctx.lineTo(maw.aimX, maw.aimY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }
    ctx.restore();
  }

  function paintThreats(state) {
    for (const threat of state.hazards) {
      if (threat.kind === 'power') { paintCharm(threat, state); continue; }
      const dim = threat.stun > 0 ? 0.45 : 1;
      ctx.save();
      ctx.globalAlpha = dim;
      if (threat.kind === 'urchin') paintUrchin(threat, state);
      else if (threat.kind === 'jelly') paintJelly(threat, state);
      else if (threat.kind === 'eel') paintEel(threat, state);
      else if (threat.kind === 'maw') paintMaw(threat, state);
      ctx.restore();
      if (threat.stun > 0 && threat.kind !== 'maw') {
        text('z z', threat.x, threat.y - threat.radius - 10, 'bold 13px system-ui, sans-serif', 'rgba(157,255,110,0.9)');
      }
    }
  }

  /** Luma: a little lanternfish with a wagging tail and a lit lure. */
  function paintSwimmer(state) {
    const p = state.player;
    if (state.screen === 'over') return;
    if (p.safe > 0 && Math.floor(state.time * 12) % 2 === 0 && state.screen === 'play') {
      ctx.save();
      ctx.globalAlpha = 0.45;
    }
    const wag = Math.sin(p.wiggle * 9) * 0.35;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.heading);
    // Tail.
    ctx.fillStyle = '#2f9db8';
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-22, -9 + wag * 14);
    ctx.lineTo(-22, 9 + wag * 14);
    ctx.closePath();
    ctx.fill();
    // Body.
    const body = ctx.createLinearGradient(0, -PLAYER.radius, 0, PLAYER.radius);
    body.addColorStop(0, '#9beeff');
    body.addColorStop(0.55, '#37b6d6');
    body.addColorStop(1, '#146a86');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, PLAYER.radius + 4, PLAYER.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    // Belly glow.
    ctx.fillStyle = 'rgba(190,245,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eye.
    disc(8, -3.5, 3, '#04101d', 1);
    disc(9, -4.5, 1.4, '#ffffff', 1);
    // The lure: a stalk forward with a lit bead.
    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.quadraticCurveTo(16, -12, 15, -16);
    ctx.stroke();
    ctx.restore();
    glowDisc(p.x + Math.cos(p.heading - 0.6) * 17, p.y + Math.sin(p.heading - 0.6) * 17, 3.5, '#ffe9a8', 9);
    if (p.dashing > 0) {
      ctx.strokeStyle = 'rgba(127,231,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const back = 26 + i * 9;
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(p.heading) * back, p.y - Math.sin(p.heading) * back - 6 + i * 6);
        ctx.lineTo(p.x - Math.cos(p.heading) * (back + 12), p.y - Math.sin(p.heading) * (back + 12) - 6 + i * 6);
        ctx.stroke();
      }
    }
    if (p.safe > 0 && Math.floor(state.time * 12) % 2 === 0 && state.screen === 'play') ctx.restore();
  }

  function paintFx(state) {
    for (const spark of state.particles) {
      disc(spark.x, spark.y, spark.size, spark.color, Math.max(0, spark.life / spark.span));
    }
    for (const note of state.floaters) {
      text(note.text, note.x, note.y, 'bold 14px system-ui, sans-serif', `rgba(255,255,255,${Math.max(0, Math.min(1, note.life / 0.9))})`);
    }
    if (state.flashLeft > 0) {
      ctx.fillStyle = `rgba(230,255,240,${Math.min(0.32, state.flashLeft * 0.35)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  /** Score, lives, wave, Surge, combo, dash and the current — one screen. */
  function paintHud(state, best) {
    // Score, top centre.
    text('SCORE', VIEW.width / 2, 22, 'bold 12px system-ui, sans-serif', 'rgba(127,231,255,0.8)');
    text(String(state.score), VIEW.width / 2, 46, 'bold 30px system-ui, sans-serif', '#eafcff');
    // Lives, top left, as little lanternfish.
    text('LIVES', 20, 22, 'bold 12px system-ui, sans-serif', 'rgba(127,231,255,0.8)', 'left');
    for (let i = 0; i < PLAYER.startLives; i += 1) {
      const x = 30 + i * 26;
      const y = 46;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = i < state.lives ? 1 : 0.25;
      ctx.fillStyle = '#37b6d6';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-14, -5);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fill();
      disc(4, -2, 1.6, '#04101d', 1);
      ctx.restore();
    }
    // Wave, top right.
    text('WAVE', VIEW.width - 20, 22, 'bold 12px system-ui, sans-serif', 'rgba(127,231,255,0.8)', 'right');
    text(String(state.wave), VIEW.width - 20, 46, 'bold 30px system-ui, sans-serif', '#eafcff', 'right');
    if (best > 0) text(`BEST ${best}`, VIEW.width - 20, 68, 'bold 12px system-ui, sans-serif', 'rgba(127,231,255,0.6)', 'right');
    // Surge meter, bottom centre.
    const barW = 230;
    const barX = VIEW.width / 2 - barW / 2;
    const barY = VIEW.height - 34;
    const ready = state.surge >= SURGE.max;
    text(ready ? 'LUMEN SURGE — READY! PRESS F' : 'LUMEN SURGE — F', VIEW.width / 2, barY - 12, 'bold 12px system-ui, sans-serif', ready ? COLORS.surge : 'rgba(127,231,255,0.8)');
    ctx.fillStyle = 'rgba(4,16,29,0.85)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 14, 7);
    ctx.fill();
    ctx.strokeStyle = ready ? COLORS.surge : 'rgba(127,231,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const fill = Math.min(1, state.surge / SURGE.max);
    if (fill > 0) {
      const pulse = ready ? 0.75 + 0.25 * Math.sin(state.time * 8) : 1;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = state.doubleLeft > 0 ? COLORS.gold : COLORS.surge;
      ctx.beginPath();
      ctx.roundRect(barX + 2, barY + 2, Math.max(0, (barW - 4) * fill), 10, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (state.doubleLeft > 0) text(`2X POINTS ${Math.ceil(state.doubleLeft)}s`, VIEW.width / 2, barY + 28, 'bold 12px system-ui, sans-serif', COLORS.gold);
    // Combo, bottom left.
    const comboLabel = state.combo > 1 ? `COMBO x${state.combo}` : 'COMBO x1';
    text(comboLabel, 20, VIEW.height - 26, 'bold 15px system-ui, sans-serif', state.combo > 1 ? COLORS.gold : 'rgba(127,231,255,0.6)', 'left');
    if (state.combo > 1) {
      const cw = 90;
      ctx.fillStyle = 'rgba(4,16,29,0.85)';
      ctx.fillRect(20, VIEW.height - 18, cw, 5);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(20, VIEW.height - 18, cw * Math.max(0, state.comboLeft / PLANKTON.comboWindow), 5);
    }
    // Dash and current, bottom right.
    const dashReady = state.player.dashWait <= 0;
    text(dashReady ? 'DASH READY — SPACE' : 'DASH…', VIEW.width - 20, VIEW.height - 26, 'bold 13px system-ui, sans-serif', dashReady ? 'rgba(127,231,255,0.9)' : 'rgba(127,231,255,0.45)', 'right');
    text(state.current.name, VIEW.width - 20, VIEW.height - 44, 'bold 12px system-ui, sans-serif', 'rgba(127,231,255,0.7)', 'right');
    // Active charm timers, just above the Surge bar.
    const charms = [];
    if (state.magnetLeft > 0) charms.push(`MAGNET ${Math.ceil(state.magnetLeft)}s`);
    if (state.inkLeft > 0) charms.push(`INK ${Math.ceil(state.inkLeft)}s`);
    if (charms.length > 0) text(charms.join('  ·  '), VIEW.width / 2, barY - 30, 'bold 12px system-ui, sans-serif', COLORS.violet);
  }

  /** The wave banner, fading as its clock runs out. */
  function paintBanner(state) {
    if (state.waveBanner <= 0) return;
    const alpha = Math.min(1, state.waveBanner / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    text(state.bannerText, VIEW.width / 2, VIEW.height * 0.38, 'bold 44px system-ui, sans-serif', '#eafcff');
    const sub = mawWave(state.wave)
      ? 'SHE HUNTS IN THE DARK — WATCH HER LANTERN'
      : `EAT ${quotaFor(state.wave)} MOTES TO CLEAR THE WAVE`;
    text(sub, VIEW.width / 2, VIEW.height * 0.38 + 34, 'bold 14px system-ui, sans-serif', 'rgba(127,231,255,0.85)');
    ctx.restore();
  }

  /** What THE MAW is doing, in words, while she does it. */
  function paintMawCallout(state) {
    const maw = state.hazards.find((t) => t.kind === 'maw');
    if (maw === undefined) return;
    let line = null;
    let color = COLORS.maw;
    if (maw.phase === 'lurk') line = 'THE MAW STIRS IN THE DARK…';
    else if (maw.phase === 'lure') line = 'THE MAW LURES YOU — SWIM AWAY!';
    else if (maw.phase === 'telegraph') line = 'SHE TAKES AIM — DODGE!';
    else if (maw.phase === 'charge') line = 'SHE CHARGES — DODGE!';
    else if (maw.phase === 'stunned') { line = 'STUNNED — GRAZE HER! +100'; color = COLORS.gold; }
    if (line === null) return;
    const pulse = maw.phase === 'lure' ? 0.7 + 0.3 * Math.sin(state.time * 7) : 1;
    ctx.save();
    ctx.globalAlpha = pulse;
    text(line, VIEW.width / 2, 92, 'bold 16px system-ui, sans-serif', color);
    ctx.restore();
  }

  function paintTitle(state, best) {
    ctx.fillStyle = 'rgba(2,8,15,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 330, 108, 660, 380, 'rgba(4,16,29,0.82)');
    text('LUMEN REEF', VIEW.width / 2, 168, 'bold 56px system-ui, sans-serif', '#eafcff');
    text('— LANTERNFISH RUN —', VIEW.width / 2, 208, 'bold 16px system-ui, sans-serif', COLORS.glow);
    text('Eat the glow. Graze the dark. Mind the Maw.', VIEW.width / 2, 244, '15px system-ui, sans-serif', 'rgba(234,252,255,0.85)');
    text('WASD / ARROWS — swim      SPACE / CLICK — dash', VIEW.width / 2, 292, '14px system-ui, sans-serif', 'rgba(127,231,255,0.9)');
    text('F — LUMEN SURGE when the meter is full      P — pause      M — mute', VIEW.width / 2, 318, '14px system-ui, sans-serif', 'rgba(127,231,255,0.9)');
    text('Graze a hazard close for +25 and Surge charge.', VIEW.width / 2, 352, '14px system-ui, sans-serif', 'rgba(127,231,255,0.9)');
    text('Every 5th wave THE MAW hunts: lure, charge, stunned.', VIEW.width / 2, 376, '14px system-ui, sans-serif', 'rgba(127,231,255,0.9)');
    text('A golden mote hides in every wave — worth 5x.', VIEW.width / 2, 400, '14px system-ui, sans-serif', COLORS.gold);
    if (best > 0) text(`BEST ${best}`, VIEW.width / 2, 436, 'bold 15px system-ui, sans-serif', COLORS.gold);
    const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = blink;
    text('PRESS ENTER OR SPACE TO SWIM', VIEW.width / 2, 466, 'bold 17px system-ui, sans-serif', '#ffffff');
    ctx.restore();
  }

  function paintPaused() {
    ctx.fillStyle = 'rgba(2,8,15,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 170, VIEW.height / 2 - 70, 340, 140, 'rgba(4,16,29,0.85)');
    text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 22, 'bold 36px system-ui, sans-serif', '#eafcff');
    text('P or ENTER — resume', VIEW.width / 2, VIEW.height / 2 + 22, '15px system-ui, sans-serif', 'rgba(127,231,255,0.9)');
  }

  function paintOver(state, best) {
    ctx.fillStyle = 'rgba(2,8,15,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 280, 130, 560, 330, 'rgba(4,16,29,0.88)');
    text('THE REEF GOES DARK', VIEW.width / 2, 182, 'bold 38px system-ui, sans-serif', '#eafcff');
    text('FINAL SCORE', VIEW.width / 2, 232, 'bold 13px system-ui, sans-serif', 'rgba(127,231,255,0.8)');
    text(String(state.score), VIEW.width / 2, 268, 'bold 44px system-ui, sans-serif', COLORS.gold);
    text(`WAVE ${state.wave}   ·   PLANKTON ${state.totalEaten}   ·   GRAZES ${state.grazes}`, VIEW.width / 2, 316, 'bold 15px system-ui, sans-serif', 'rgba(234,252,255,0.9)');
    text(`BEST ${best}`, VIEW.width / 2, 348, 'bold 15px system-ui, sans-serif', 'rgba(127,231,255,0.85)');
    const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = blink;
    text('PRESS ENTER TO SWIM AGAIN', VIEW.width / 2, 398, 'bold 16px system-ui, sans-serif', '#ffffff');
    ctx.restore();
  }

  return {
    draw(state, screen, best) {
      paintWater(state);
      paintCurrent(state);
      paintMotes(state);
      paintThreats(state);
      paintSwimmer(state);
      paintFx(state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        paintHud(state, best);
        paintBanner(state);
        paintMawCallout(state);
      }
      if (screen === SCREEN_TITLE) paintTitle(state, best);
      else if (screen === SCREEN_PAUSED) paintPaused();
      else if (screen === SCREEN_OVER) paintOver(state, best);
    },
  };
}
