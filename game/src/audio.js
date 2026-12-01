// Synthesised sound, no audio files: every effect is a short WebAudio
// oscillator envelope, so the game ships no assets and never fetches anything.
// The eat blip climbs a semitone with the combo, so a long chain sounds like a
// rising scale; the Surge flash is a bright two-note chime, and THE MAW gets a
// low warning growl when she starts her charge.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx === null) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const now = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    eat(combo) {
      const step = Math.min(combo, 12);
      tone(540 * Math.pow(1.059463, step), 0.09, 'sine', 0.16, 810 * Math.pow(1.059463, step));
    },
    graze() { tone(1240, 0.12, 'triangle', 0.1, 1860); },
    dash() { tone(320, 0.16, 'sawtooth', 0.05, 95); },
    hit() { tone(150, 0.3, 'square', 0.18, 50); tone(65, 0.35, 'sine', 0.22, 38); },
    power() { tone(660, 0.1, 'sine', 0.14); setTimeout(() => tone(880, 0.12, 'sine', 0.14), 70); setTimeout(() => tone(1320, 0.16, 'sine', 0.12), 140); },
    surge() { tone(980, 0.18, 'sine', 0.16, 1560); setTimeout(() => tone(1560, 0.3, 'sine', 0.14, 2080), 120); },
    maw() { tone(110, 0.5, 'sawtooth', 0.14, 55); tone(82, 0.55, 'square', 0.08, 41); },
    wave() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.12), i * 80));
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.12), i * 160));
    },
  };
}
