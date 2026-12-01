// The renderer: one canvas, procedural vector art, no images. The reef is a
// deep indigo gradient with god rays, drifting motes, anemone silhouettes and
// the wave's current drawn as slow arrows; the fish glows, the hazards read at
// a glance (spikes, bells, hunters, the Matriarch), and the HUD is always on
// one screen: score at the top, lives in a corner, the wave number opposite,
// the Surge meter along the bottom, and a game over that shows the final score.
import { COLORS, PLANKTON, SURGE, VIEW } from './config.js';
import { KIND_EEL, KIND_GOLDEN, KIND_JELLY, KIND_MAW, KIND_PLANKTON, KIND_POWER, KIND_URCHIN, MAW_CHARGE, MAW_LURE, MAW_STUNNED, POWER_INK, POWER_MAGNET, POWER_SHIELD } from './entities.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas, decorSeed = 20261201) {
  const ctx = canvas.getContext('2d');
  // Seeded decor so the reef looks the same every visit (and every screenshot).
  let s = decorSeed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const motes = [];
  for (let i = 0; i < 80; i += 1) {
    motes.push({ x: rnd() * VIEW.width, y: rnd() * VIEW.height, r: 0.6 + rnd() * 1.8, s: 4 + rnd() * 10, p: rnd() * Math.PI * 2 });
  }
  const anemones = [];
  for (let i = 0; i < 11; i += 1) {
    anemones.push({ x: 30 + i * 88 + rnd() * 40, h: 26 + rnd() * 64, w: 14 + rnd() * 22, hue: rnd() });
  }
  const arrows = [];
  for (let i = 0; i < 14; i += 1) {
    arrows.push({ x: rnd() * VIEW.width, y: 90 + rnd() * (VIEW.height - 140), p: rnd() * Math.PI * 2 });
  }

  function background(state) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#0d2a40');
    g.addColorStop(0.55, '#06121f');
    g.addColorStop(1, '#02080f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // God rays from the surface.
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#7fe7ff';
    for (let i = 0; i < 5; i += 1) {
      const x = 100 + i * 195 + Math.sin(state.time * 0.2 + i) * 22;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 64, 0);
      ctx.lineTo(x + 150, VIEW.height);
      ctx.lineTo(x + 44, VIEW.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // The trench current, drawn as slow chevrons drifting with it.
    const cur = state.current;
    if (cur && (cur.x !== 0 || cur.y !== 0)) {
      const ang = Math.atan2(cur.y, cur.x);
      ctx.save();
      ctx.strokeStyle = 'rgba(127,231,255,0.16)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (const a of arrows) {
        const ax = (a.x + state.time * cur.x * 0.6) % VIEW.width;
        const ay = (a.y + state.time * cur.y * 0.6) % (VIEW.height - 60) + 70;
        ctx.save();
        ctx.translate(ax < 0 ? ax + VIEW.width : ax, ay);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-8, -7);
        ctx.lineTo(6, 0);
        ctx.lineTo(-8, 7);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    // Drifting motes.
    ctx.fillStyle = '#9fd8ef';
    for (const m of motes) {
      const y = (m.y + state.time * m.s) % VIEW.height;
      ctx.globalAlpha = 0.12 + 0.1 * Math.sin(state.time + m.p);
      ctx.beginPath();
      ctx.arc(m.x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Anemone silhouettes along the floor.
    for (const a of anemones) {
      ctx.strokeStyle = a.hue > 0.5 ? '#14424f' : '#0f3442';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k += 1) {
        ctx.beginPath();
        ctx.moveTo(a.x + k * 4, VIEW.height);
        ctx.quadraticCurveTo(a.x + k * 5, VIEW.height - a.h * 0.6, a.x + k * 7 + Math.sin(state.time + a.x) * 3, VIEW.height - a.h);
        ctx.stroke();
      }
    }
    // Surge flash washes the reef green-white.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(157,255,110,${state.flash * 0.25})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawFish(p, state) {
    const blink = state.invuln > 0 && Math.floor(state.time * 14) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    const angle = Math.atan2(p.dir.y, p.dir.x);
    ctx.rotate(angle);
    ctx.globalAlpha = blink ? 0.35 : 1;
    // Glow halo — green while the Surge burns, cyan otherwise.
    const glowCol = state.surgeDouble > 0 ? '157,255,110' : '127,231,255';
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
    glow.addColorStop(0, `rgba(${glowCol},0.55)`);
    glow.addColorStop(1, `rgba(${glowCol},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    // Tail, wagging.
    const wag = Math.sin(state.time * 11) * 5;
    ctx.fillStyle = '#2fa8c9';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(-28, -11 + wag);
    ctx.lineTo(-28, 11 + wag);
    ctx.closePath();
    ctx.fill();
    // Body with a belly stripe.
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9f43';
    ctx.beginPath();
    ctx.ellipse(1, 4, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Lantern lure on a stalk.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(13, -7);
    ctx.quadraticCurveTo(25, -18, 32, -9);
    ctx.stroke();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath();
    ctx.arc(33, -9, 4.5 + Math.sin(state.time * 6) * 1.3, 0, Math.PI * 2);
    ctx.fill();
    // Eye and gill.
    ctx.fillStyle = '#06121f';
    ctx.beginPath();
    ctx.arc(10, -3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(6,18,31,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.lineTo(-4, 6);
    ctx.stroke();
    ctx.restore();
    // Shield bubble.
    if (state.shield) {
      ctx.strokeStyle = 'rgba(127,231,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 27 + Math.sin(state.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPlankton(f) {
    const golden = f.kind === KIND_GOLDEN;
    const pulse = 1 + Math.sin(f.phase) * 0.2;
    const col = golden ? '255,209,102' : '127,231,255';
    const glow = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, 24 * pulse);
    glow.addColorStop(0, `rgba(${col},0.9)`);
    glow.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 24 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = golden ? '#fff3c4' : '#eafcff';
    ctx.beginPath();
    ctx.arc(f.x, f.y, (golden ? 7 : 5) * pulse, 0, Math.PI * 2);
    ctx.fill();
    if (golden) {
      ctx.strokeStyle = 'rgba(255,209,102,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 12 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawUrchin(h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    const stunned = h.stunned > 0;
    ctx.fillStyle = '#2b1a2e';
    ctx.strokeStyle = stunned ? '#9dff6e' : '#ff7a6b';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + h.phase * 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a6b';
    ctx.beginPath();
    ctx.arc(-3, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawJelly(h) {
    const pulse = 1 + Math.sin(h.phase * 2) * 0.15;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(pulse, 1 / pulse);
    const g = ctx.createRadialGradient(0, -4, 2, 0, 0, 26);
    const stunned = h.stunned > 0;
    g.addColorStop(0, stunned ? 'rgba(157,255,110,0.9)' : 'rgba(179,136,255,0.9)');
    g.addColorStop(1, stunned ? 'rgba(157,255,110,0.25)' : 'rgba(179,136,255,0.25)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(216,190,255,0.85)';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 7, 2);
      ctx.quadraticCurveTo(i * 7 + Math.sin(h.phase + i) * 5, 18, i * 7, 30 + Math.sin(h.phase * 1.5 + i) * 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEel(h) {
    ctx.save();
    ctx.strokeStyle = h.stunned > 0 ? '#9dff6e' : '#ff5d8f';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const pts = [{ x: h.x, y: h.y }, ...h.trail];
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = h.stunned > 0 ? '#9dff6e' : '#ff5d8f';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(h.x + 5, h.y - 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06121f';
    ctx.beginPath();
    ctx.arc(h.x + 6, h.y - 4, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawMaw(h, state) {
    ctx.save();
    // Charge telegraph: a warning line from her jaws toward the charge.
    if (h.mawState === MAW_CHARGE) {
      ctx.strokeStyle = 'rgba(255,93,143,0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.lineTo(h.x + h.chargeDir.x * 420, h.y + h.chargeDir.y * 420);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Lure pulse: rings rolling out from her lantern while she pulls.
    if (h.mawState === MAW_LURE) {
      const ring = (state.time * 40) % 90;
      ctx.strokeStyle = `rgba(255,209,102,${0.5 - ring / 180})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.x + 52, h.y - 26, 10 + ring, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = h.mawState === MAW_STUNNED ? '#9dff6e' : '#c9184a';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    for (const t of h.trail) ctx.lineTo(t.x, t.y);
    ctx.globalAlpha = 0.45;
    ctx.stroke();
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, 64);
    g.addColorStop(0, 'rgba(255,93,143,0.7)');
    g.addColorStop(1, 'rgba(255,93,143,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 64, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = '#ff5d8f';
    ctx.beginPath();
    ctx.arc(h.x, h.y, 36, 0, Math.PI * 2);
    ctx.fill();
    // Jaws: a crescent mouth, open wide while charging.
    ctx.fillStyle = '#7a0e2e';
    ctx.beginPath();
    ctx.moveTo(h.x + 18, h.y + 6);
    ctx.arc(h.x + 18, h.y + 6, h.mawState === MAW_CHARGE ? 20 : 12, -0.6, 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(h.x + 24 + i * 7, h.y + 2);
      ctx.lineTo(h.x + 27 + i * 7, h.y + 12);
      ctx.lineTo(h.x + 30 + i * 7, h.y + 2);
      ctx.closePath();
      ctx.fill();
    }
    // Her lantern, dangling ahead of her.
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(h.x + 30, h.y - 18);
    ctx.quadraticCurveTo(h.x + 48, h.y - 34, h.x + 56, h.y - 26);
    ctx.stroke();
    ctx.fillStyle = '#fff6c9';
    ctx.beginPath();
    ctx.arc(h.x + 57, h.y - 25, 6 + Math.sin(state.time * 5) * 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Eye.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(h.x + 14, h.y - 12, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9184a';
    ctx.beginPath();
    ctx.arc(h.x + 16, h.y - 12, 3.6, 0, Math.PI * 2);
    ctx.fill();
    // The readable state label, so the hunt is never a surprise. It stays
    // inside the frame even when she is still swimming in from the edge.
    const labelColors = { LURK: '#7fa8bd', LURE: '#ffd166', CHARGE: '#ff5d8f', STUNNED: '#9dff6e' };
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = labelColors[h.mawState] ?? '#fff';
    ctx.fillText(`THE MAW · ${h.mawState}`, Math.min(Math.max(h.x, 95), VIEW.width - 95), h.y - 58);
    ctx.restore();
  }

  function drawPower(h) {
    const colors = { [POWER_SHIELD]: '#7fe7ff', [POWER_MAGNET]: '#ffd166', [POWER_INK]: '#b388ff' };
    const labels = { [POWER_SHIELD]: 'S', [POWER_MAGNET]: 'M', [POWER_INK]: 'I' };
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.fillStyle = colors[h.power] ?? '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 13 + Math.sin(h.phase) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#06121f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[h.power] ?? '?', 0, 1);
    ctx.restore();
  }

  function hud(state, best) {
    // Top bar.
    ctx.fillStyle = 'rgba(3,10,20,0.55)';
    ctx.fillRect(0, 0, VIEW.width, 56);
    ctx.fillStyle = '#0a2436';
    ctx.fillRect(0, 56, VIEW.width, 2);
    // Lives, top-left: lantern icons.
    for (let i = 0; i < 3; i += 1) {
      const x = 26 + i * 30;
      const y = 28;
      ctx.save();
      ctx.globalAlpha = i < state.lives ? 1 : 0.18;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6c9';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Score, top-centre.
    ctx.fillStyle = '#e8f6ff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.width / 2, 26);
    ctx.fillStyle = '#7fa8bd';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('SCORE', VIEW.width / 2, 46);
    // Wave, top-right.
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`WAVE ${state.wave}`, VIEW.width - 24, 24);
    ctx.fillStyle = '#7fa8bd';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, VIEW.width - 24, 44);
    // Combo meter, bottom-left.
    if (state.combo > 1) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff7a6b';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`COMBO x${state.combo}`, 24, VIEW.height - 56);
      ctx.fillStyle = '#123a4d';
      ctx.fillRect(24, VIEW.height - 48, 120, 5);
      ctx.fillStyle = '#ff7a6b';
      ctx.fillRect(24, VIEW.height - 48, 120 * (state.comboTimer / PLANKTON.comboWindow), 5);
    }
    // Surge meter, bottom-centre: fills with every graze and meal.
    const sw = 220;
    const sx = VIEW.width / 2 - sw / 2;
    const sy = VIEW.height - 30;
    ctx.textAlign = 'center';
    ctx.fillStyle = state.surge >= SURGE.max ? '#9dff6e' : '#7fa8bd';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(state.surge >= SURGE.max ? 'SURGE READY — PRESS F!' : `SURGE ${Math.floor(state.surge)}%`, VIEW.width / 2, sy - 8);
    ctx.fillStyle = '#123a4d';
    ctx.fillRect(sx, sy, sw, 8);
    ctx.fillStyle = state.surge >= SURGE.max ? '#9dff6e' : '#3fae5a';
    ctx.fillRect(sx, sy, sw * (state.surge / SURGE.max), 8);
    if (state.surgeDouble > 0) {
      ctx.fillStyle = '#9dff6e';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(`DOUBLE POINTS ${Math.ceil(state.surgeDouble)}s`, VIEW.width / 2, sy - 24);
    }
    // Dash cooldown + current, bottom-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = state.dashCooldown <= 0 ? '#7fe7ff' : '#4a6b7d';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(state.dashCooldown <= 0 ? 'DASH READY [SPACE]' : 'DASH…', VIEW.width - 24, VIEW.height - 24);
    if (state.current && state.current.name) {
      ctx.fillStyle = '#7fa8bd';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(state.current.name, VIEW.width - 24, VIEW.height - 44);
    }
    if (state.magnet > 0 || state.ink > 0 || state.shield) {
      const bits = [];
      if (state.shield) bits.push('SHIELD');
      if (state.magnet > 0) bits.push(`MAGNET ${Math.ceil(state.magnet)}s`);
      if (state.ink > 0) bits.push(`INK ${Math.ceil(state.ink)}s`);
      ctx.fillStyle = '#b388ff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(bits.join('  ·  '), VIEW.width - 24, VIEW.height - 64);
    }
  }

  function centreText(title, sub, color) {
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 60);
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(sub, VIEW.width / 2, VIEW.height / 2 - 16);
  }

  return {
    draw(state, screen, best) {
      ctx.save();
      if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * state.shake * 30, (Math.random() - 0.5) * state.shake * 30);
      }
      background(state);
      // Dash trail.
      for (const t of state.trail) {
        ctx.globalAlpha = t.life * 2;
        ctx.fillStyle = '#7fe7ff';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const f of state.food) drawPlankton(f);
      for (const h of state.hazards) {
        if (h.kind === KIND_URCHIN) drawUrchin(h);
        else if (h.kind === KIND_JELLY) drawJelly(h);
        else if (h.kind === KIND_EEL) drawEel(h);
        else if (h.kind === KIND_MAW) drawMaw(h, state);
        else if (h.kind === KIND_POWER) drawPower(h);
      }
      // Particles.
      for (const pt of state.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (screen !== SCREEN_TITLE) drawFish(state.player, state);
      // Popups.
      ctx.textAlign = 'center';
      for (const pop of state.popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) hud(state, best);
      if (state.waveBanner > 0 && screen === SCREEN_PLAY) {
        ctx.textAlign = 'center';
        ctx.globalAlpha = Math.min(1, state.waveBanner);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 40px system-ui, sans-serif';
        ctx.fillText(`WAVE ${state.wave}`, VIEW.width / 2, 150);
        ctx.globalAlpha = 1;
      }
      if (screen === SCREEN_TITLE) {
        ctx.fillStyle = 'rgba(3,10,20,0.45)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        centreText('LUMEN REEF', 'A lanternfish arcade — eat the glow, graze the dark.', '#7fe7ff');
        ctx.fillStyle = '#e8f6ff';
        ctx.font = '17px system-ui, sans-serif';
        ctx.fillText('WASD / ARROWS to swim · SPACE or CLICK to dash · F for SURGE', VIEW.width / 2, VIEW.height / 2 + 22);
        ctx.fillText('Eat plankton to build a combo · skim hazards for GRAZE points', VIEW.width / 2, VIEW.height / 2 + 48);
        ctx.fillText('Graze to charge the SURGE — at full, flash the reef and double points', VIEW.width / 2, VIEW.height / 2 + 74);
        ctx.fillText('Beware THE MAW, Anglerfish Matriarch of the Trench · 3 lives', VIEW.width / 2, VIEW.height / 2 + 100);
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText('PRESS ENTER OR CLICK TO DIVE IN', VIEW.width / 2, VIEW.height / 2 + 142);
        if (best > 0) {
          ctx.fillStyle = '#7fa8bd';
          ctx.font = '15px system-ui, sans-serif';
          ctx.fillText(`BEST ${best}`, VIEW.width / 2, VIEW.height / 2 + 172);
        }
      }
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(3,10,20,0.55)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        centreText('PAUSED', 'Press P to keep swimming.', '#e8f6ff');
      }
      if (screen === SCREEN_OVER) {
        ctx.fillStyle = 'rgba(3,10,20,0.6)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        centreText('GAME OVER', state.deathReason, '#ff7a6b');
        ctx.fillStyle = '#e8f6ff';
        ctx.font = 'bold 34px system-ui, sans-serif';
        ctx.fillText(`FINAL SCORE  ${state.score}`, VIEW.width / 2, VIEW.height / 2 + 30);
        ctx.font = '17px system-ui, sans-serif';
        ctx.fillStyle = '#7fa8bd';
        ctx.fillText(`Wave ${state.wave}  ·  ${state.eaten} plankton eaten  ·  ${state.grazes} grazes`, VIEW.width / 2, VIEW.height / 2 + 66);
        if (state.score >= best && state.score > 0) {
          ctx.fillStyle = '#ffd166';
          ctx.font = 'bold 18px system-ui, sans-serif';
          ctx.fillText('NEW BEST!', VIEW.width / 2, VIEW.height / 2 + 96);
        }
        ctx.fillStyle = '#ffd166';
        ctx.font = 'bold 19px system-ui, sans-serif';
        ctx.fillText('PRESS R TO SWIM AGAIN', VIEW.width / 2, VIEW.height / 2 + 130);
      }
      ctx.restore();
    },
  };
}
