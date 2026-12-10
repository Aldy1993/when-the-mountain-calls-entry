// Tiny WebAudio synth: footsteps, strikes, pickups, gates, death and victory.
// No audio files, no network — every sound is an oscillator.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.05, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t = ac.currentTime + when;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    step() { tone(180, 0.05, 'triangle', 0.02); },
    strike() { tone(140, 0.12, 'sawtooth', 0.06); tone(90, 0.15, 'square', 0.04, 0.02); },
    hurt() { tone(110, 0.2, 'sawtooth', 0.07); },
    pickup() { tone(660, 0.08, 'sine', 0.05); tone(880, 0.12, 'sine', 0.05, 0.07); },
    gate() { tone(320, 0.25, 'sine', 0.05); tone(480, 0.3, 'sine', 0.04, 0.12); },
    stir() { tone(70, 0.6, 'sawtooth', 0.08); tone(55, 0.7, 'square', 0.05, 0.1); },
    death() { tone(220, 0.5, 'sine', 0.07); tone(165, 0.7, 'sine', 0.07, 0.2); tone(110, 1.0, 'sine', 0.07, 0.45); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'sine', 0.06, i * 0.13)); },
  };
}
