/* =====================================================================
   WORD STRIKE — Synthesized Web Audio API Sound Effects
   Zero external audio files needed — instant & snappy!
   ===================================================================== */

window.SoundFX = (() => {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration = 0.18, volume = 0.12, filterFreq = 1200, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const bufferSize = Math.floor(c.sampleRate * duration);
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = buffer;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = 1.2;

    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  return {
    setEnabled(val) {
      enabled = Boolean(val);
    },
    isEnabled() {
      return enabled;
    },
    unlock() {
      ensureCtx();
    },

    click() {
      tone(520, 0.06, 'triangle', 0.11, 700);
    },

    drop() {
      // Plump bubbly pop
      tone(290, 0.12, 'sine', 0.2, 620);
      tone(580, 0.09, 'triangle', 0.1, 880, 0.04);
    },

    select(index = 0) {
      // Ascending cheerful marimba scale
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
      const f = scale[Math.min(index, scale.length - 1)];
      tone(f, 0.11, 'triangle', 0.16, f * 1.03);
      tone(f * 2, 0.06, 'sine', 0.05);
    },

    deselect() {
      tone(420, 0.08, 'sine', 0.1, 280);
    },

    strike(len = 3) {
      // Electric lightning zap + celebratory rising chord!
      noiseBurst(0.22, 0.14, 2400, 0);
      tone(180, 0.18, 'sawtooth', 0.09, 920, 0);
      const base = len >= 5 ? 587.33 : 523.25;
      const notes = len >= 6
        ? [base, base * 1.25, base * 1.5, base * 2, base * 2.5]
        : [base, base * 1.25, base * 1.5, base * 2];
      notes.forEach((f, i) => {
        tone(f, 0.28, 'triangle', 0.14, f * 1.01, 0.05 + i * 0.055);
      });
    },

    invalid() {
      // Playful cartoon boing/buzzer
      tone(220, 0.14, 'sawtooth', 0.09, 155, 0);
      tone(165, 0.18, 'sawtooth', 0.09, 115, 0.1);
    },

    bomb() {
      noiseBurst(0.35, 0.22, 420, 0);
      tone(160, 0.34, 'sine', 0.24, 38, 0);
    },

    swap() {
      tone(400, 0.14, 'triangle', 0.14, 980, 0);
      tone(980, 0.16, 'sine', 0.12, 560, 0.11);
    },

    hint() {
      tone(660, 0.14, 'sine', 0.14, 990, 0);
      tone(990, 0.18, 'sine', 0.12, 1320, 0.09);
    },

    tick() {
      tone(900, 0.045, 'square', 0.045, 760);
    },

    buy() {
      tone(880, 0.08, 'triangle', 0.15, 1175, 0);
      tone(1320, 0.18, 'sine', 0.14, 1340, 0.06);
    },

    victory() {
      const fanfare = [
        [523.25, 0.14, 0.0],
        [659.25, 0.14, 0.11],
        [783.99, 0.14, 0.22],
        [1046.5, 0.42, 0.34],
        [783.99, 0.14, 0.56],
        [1046.5, 0.55, 0.7]
      ];
      fanfare.forEach(([f, d, t]) => {
        tone(f, d, 'triangle', 0.17, f, t);
        tone(f * 1.5, d * 0.7, 'sine', 0.06, f * 1.5, t);
      });
    }
  };
})();
