// WebAudio synth sound effects: every sound is an oscillator or a noise buffer built at
// run time, so the game ships no audio files. The context is created lazily on the first
// user gesture (browsers block audio before one) and M toggles mute.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freqStart, freqEnd, duration, type, volume, delay) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (delay || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, volume, filterFreq, delay) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() { return muted; },
    shoot() { tone(880, 320, 0.09, 'square', 0.12); },
    enemyShoot() { tone(220, 140, 0.12, 'sawtooth', 0.07); },
    hit() { noise(0.18, 0.25, 900); tone(160, 60, 0.18, 'sawtooth', 0.18); },
    explosion() { noise(0.45, 0.4, 700); tone(120, 30, 0.4, 'sine', 0.3); },
    pickup() { tone(660, 990, 0.1, 'sine', 0.16); tone(990, 1320, 0.12, 'sine', 0.14, 0.07); },
    buy() { tone(523, 523, 0.1, 'triangle', 0.2); tone(659, 659, 0.1, 'triangle', 0.2, 0.09); tone(784, 784, 0.18, 'triangle', 0.22, 0.18); },
    denied() { tone(180, 120, 0.16, 'square', 0.14); },
    fanfare() {
      tone(523, 523, 0.14, 'triangle', 0.2);
      tone(659, 659, 0.14, 'triangle', 0.2, 0.12);
      tone(784, 784, 0.14, 'triangle', 0.2, 0.24);
      tone(1047, 1047, 0.3, 'triangle', 0.22, 0.36);
    },
    flare() { tone(440, 880, 0.5, 'sawtooth', 0.08); },
    bossRoar() { tone(90, 45, 0.7, 'sawtooth', 0.3); noise(0.6, 0.25, 400); },
  };
}
