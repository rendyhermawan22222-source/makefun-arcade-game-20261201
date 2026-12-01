// LUMEN REEF — small sounds, made from nothing.
//
// No audio files: every cue is a short oscillator blip built the first time
// the player unlocks sound (a key press), so the game stays silent on the
// title screen and in screenshots, where there is no audio at all. Anything
// here must survive a browser with no WebAudio: every call is guarded.
export function createAudio() {
  let ctx = null;
  let muted = false;

  /** One blip: a sine or triangle tone that slides and fades. */
  function tone(start, slideTo, seconds, kind, loud) {
    if (ctx === null || muted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind;
      osc.frequency.setValueAtTime(start, now);
      if (slideTo !== start) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + seconds);
      gain.gain.setValueAtTime(loud, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // A blip is garnish: if the browser refuses it, the game plays on mute.
    }
  }

  const cues = {
    eat: () => tone(620, 940, 0.09, 'sine', 0.10),
    gold: () => { tone(880, 1320, 0.14, 'sine', 0.12); tone(1320, 1760, 0.16, 'sine', 0.07); },
    graze: () => tone(300, 210, 0.10, 'triangle', 0.09),
    dash: () => tone(240, 520, 0.12, 'triangle', 0.08),
    surge: () => { tone(180, 980, 0.35, 'sawtooth', 0.06); tone(980, 1560, 0.30, 'sine', 0.08); },
    hurt: () => tone(220, 70, 0.30, 'sawtooth', 0.12),
    wave: () => { tone(520, 520, 0.10, 'sine', 0.09); tone(780, 780, 0.14, 'sine', 0.09); },
    power: () => { tone(440, 660, 0.12, 'sine', 0.10); tone(660, 880, 0.12, 'sine', 0.08); },
    over: () => { tone(330, 110, 0.7, 'triangle', 0.12); tone(220, 82, 0.8, 'sine', 0.09); },
  };

  return {
    /** Build the audio context from a real user gesture; safe to call twice. */
    unlock() {
      if (ctx !== null) {
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext ?? window.webkitAudioContext;
        if (AC === undefined) return;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    },
    /** Flip the mute flag and report whether sound is now off. */
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Play a named cue; unknown names and a missing context are silent. */
    cue(name) {
      const play = cues[name];
      if (play !== undefined) play();
    },
  };
}
