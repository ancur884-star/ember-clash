// Synthesised sound effects with the Web Audio API: no audio files, nothing
// loaded over the network. The context starts on the first user gesture, so
// the page stays silent until the player touches it.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  function noise(dur, gain, lowFreq) {
    const c = ensure();
    if (!c || muted) return;
    const len = Math.floor(c.sampleRate * dur);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    play(name) {
      if (muted) return;
      if (name === 'hit') { noise(0.09, 0.5, 1800); tone(140, 0.09, 'sine', 0.5, 60); }
      else if (name === 'heavyHit') { noise(0.16, 0.7, 1200); tone(110, 0.18, 'sine', 0.7, 45); }
      else if (name === 'block') { tone(900, 0.05, 'square', 0.15, 500); noise(0.04, 0.2, 4000); }
      else if (name === 'jump') { tone(300, 0.12, 'sine', 0.12, 620); }
      else if (name === 'special') { tone(220, 0.25, 'sawtooth', 0.25, 880); noise(0.2, 0.25, 3000); }
      else if (name === 'super') {
        tone(110, 0.5, 'sawtooth', 0.35, 1760);
        noise(0.45, 0.5, 900);
        setTimeout(() => { tone(55, 0.4, 'sine', 0.8, 28); noise(0.35, 0.7, 500); }, 180);
      }
      else if (name === 'select') { tone(740, 0.06, 'square', 0.15); }
      else if (name === 'ko') { noise(0.5, 0.8, 700); tone(70, 0.5, 'sine', 0.8, 30); }
      else if (name === 'fight') { tone(660, 0.1, 'square', 0.2); setTimeout(() => tone(880, 0.18, 'square', 0.25), 110); }
      else if (name === 'timeup') { tone(520, 0.15, 'square', 0.2); tone(392, 0.2, 'square', 0.2); }
      else if (name === 'matchEnd') {
        [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'square', 0.22), i * 130));
      }
    },
  };
}
