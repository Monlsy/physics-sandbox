// Tiny synthesised sounds (WebAudio, no audio files): a soft pop when a part is placed, a deep
// boom for the bomb, a chime when a challenge is completed. Created lazily on the first user
// gesture so the browser's autoplay rules never block it; silent when audio is unavailable.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    try {
      if (c.state === 'suspended') c.resume();
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(gain || 0.08, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      osc.connect(g).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch {
      // Audio is a garnish: never let it break the game.
    }
  }

  return {
    pop() { tone(420, 0.08, 'triangle', 0.06, 640); },
    thunk() { tone(140, 0.12, 'sine', 0.1, 70); },
    boom() { tone(90, 0.5, 'sawtooth', 0.14, 30); },
    chime() {
      tone(660, 0.25, 'sine', 0.08);
      setTimeout(() => tone(880, 0.3, 'sine', 0.08), 90);
      setTimeout(() => tone(1320, 0.4, 'sine', 0.07), 180);
    },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
}
