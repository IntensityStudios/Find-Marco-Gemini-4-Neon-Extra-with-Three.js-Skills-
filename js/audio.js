// 100% Procedural Web Audio API Engine: algorithmic stereo reverb, 5 distinct per-stage musical scores,
// subtle per-stage ambience beds, pitch-varied SFX, ducking, mute toggle, and smooth rotary volume bus.
import { createSeededRng, clamp, Storage } from './utils.js';

const MIDI_TO_HZ = (m) => 440 * Math.pow(2, (m - 69) / 12);

// 5 distinct handcrafted procedural musical themes (one per diorama world!)
const STAGE_SCORES = {
  sunstone: {
    bpm: 108,
    leadVoice: 'marimba',
    padRoot: 50, // D3 Lydian/Major bright Mediterranean waltz
    chords: [
      [50, 57, 62, 66], // Dmaj7
      [52, 59, 64, 68], // E/D sunny Lydian lift
      [55, 62, 66, 71], // Gmaj7
      [57, 64, 69, 73], // A7sus
    ],
    melody: [74, -1, 78, 81, 78, -1, 76, 74, 71, -1, 74, 78, 76, -1, 73, -1],
    bass: [38, -1, -1, 45, 40, -1, -1, 47, 43, -1, -1, 50, 45, -1, 40, -1],
    ambienceHz: 480,
  },
  canal: {
    bpm: 92,
    leadVoice: 'celesta',
    padRoot: 43, // G Dorian twilight Venetian barcarolle
    chords: [
      [43, 50, 55, 58], // Gm7
      [48, 55, 60, 64], // C9
      [46, 53, 58, 62], // Bbmaj7
      [45, 50, 57, 60], // D7sus
    ],
    melody: [74, -1, 70, 67, 69, -1, 72, -1, 74, 77, 74, -1, 72, 69, 67, -1],
    bass: [43, -1, 50, -1, 48, -1, 55, -1, 46, -1, 53, -1, 45, -1, 50, -1],
    ambienceHz: 320,
  },
  conservatory: {
    bpm: 104,
    leadVoice: 'glass',
    padRoot: 41, // F Major delicate botanical clockwork arpeggio
    chords: [
      [41, 48, 53, 57], // Fmaj7
      [45, 52, 57, 60], // Am7
      [46, 53, 58, 62], // Bbmaj7
      [48, 55, 60, 64], // Cmaj7
    ],
    melody: [77, 72, 76, 79, 81, -1, 79, 76, 74, 77, 76, 72, 74, -1, 72, -1],
    bass: [41, -1, 48, -1, 45, -1, 52, -1, 46, -1, 53, -1, 48, -1, 55, -1],
    ambienceHz: 620,
  },
  bazaar: {
    bpm: 112,
    leadVoice: 'oud',
    padRoot: 50, // D Phrygian Dominant canyon sunset groove
    chords: [
      [50, 57, 62, 66], // D
      [51, 58, 63, 67], // Eb
      [55, 62, 67, 70], // Gm
      [50, 57, 62, 66], // D
    ],
    melody: [74, 75, 78, 75, 74, -1, 70, 74, 79, -1, 78, 75, 74, -1, 70, -1],
    bass: [38, -1, 45, 38, 39, -1, 46, 39, 43, -1, 50, 43, 38, -1, 45, -1],
    ambienceHz: 390,
  },
  observatory: {
    bpm: 94,
    leadVoice: 'bell',
    padRoot: 39, // Eb Major Pentatonic midnight lantern festival
    chords: [
      [39, 46, 51, 55], // Ebmaj7
      [44, 51, 56, 60], // Abmaj7
      [48, 55, 60, 63], // Cm7
      [46, 53, 58, 62], // Bb6
    ],
    melody: [75, -1, 79, 82, 84, -1, 82, 79, 75, -1, 77, 79, 75, -1, 70, -1],
    bass: [39, -1, -1, 46, 44, -1, -1, 51, 48, -1, -1, 55, 46, -1, 44, -1],
    ambienceHz: 260,
  },
};

export class AudioSystem {
  constructor(seed = 77) {
    this.rng = createSeededRng(seed);
    this.ctx = null;
    this.unlocked = false;
    this.volume = clamp(Storage.get('volume', 0.72), 0, 1);
    this.muted = Boolean(Storage.get('muted', false));
    this.duck = 1.0;

    this.currentStyle = 'sunstone';
    this.musicPlaying = false;
    this.urgentMode = false;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;

    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbSend = null;
    this.ambienceGain = null;
    this.ambienceFilter = null;
    this.ambienceNode = null;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 14;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.42;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.78;

      // Procedural stereo convolution reverb impulse response
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this._createReverbImpulse(1.85, 2.6);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.28;

      this.musicGain.connect(this.masterGain);
      this.musicGain.connect(this.reverbSend);
      this.sfxGain.connect(this.masterGain);
      this.sfxGain.connect(this.reverbSend);
      this.reverbSend.connect(convolver);
      convolver.connect(this.masterGain);

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(2.0);
      this._startAmbienceBed();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;

    if (this.musicPlaying && !this.schedulerTimer) {
      this._startScheduler();
    }
    return true;
  }

  _createReverbImpulse(durationSec, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        data[i] = (this.rng() * 2 - 1) * env * 0.6;
      }
    }
    return buf;
  }

  _createNoiseBuffer(durationSec) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * durationSec);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = this.rng() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.018) * 1.4;
    }
    return buf;
  }

  _startAmbienceBed() {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.032;

    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
    this.ambienceNode = src;
    this.ambienceFilter = filter;
    this.ambienceGain = gain;
  }

  setVolume(val) {
    this.volume = clamp(val, 0, 1);
    Storage.set('volume', this.volume);
    if (this.volume > 0.005 && this.muted) {
      this.muted = false;
      Storage.set('muted', false);
    }
    this._applyMasterGain();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    Storage.set('muted', this.muted);
    this._applyMasterGain();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _applyMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
  }

  duckMusic(durationSec = 0.28, amount = 0.48) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0.42 * amount, now, 0.02);
    this.musicGain.gain.setTargetAtTime(0.42, now + durationSec, 0.14);
  }

  setStageMusic(styleName) {
    this.currentStyle = STAGE_SCORES[styleName] ? styleName : 'sunstone';
    this.stepIndex = 0;
    if (this.ambienceFilter && this.ctx) {
      const score = STAGE_SCORES[this.currentStyle];
      this.ambienceFilter.frequency.setTargetAtTime(score.ambienceHz, this.ctx.currentTime, 0.35);
    }
  }

  setUrgent(isUrgent) {
    this.urgentMode = Boolean(isUrgent);
  }

  startMusic() {
    this.musicPlaying = true;
    if (!this.ctx || !this.unlocked) return;
    if (!this.schedulerTimer) this._startScheduler();
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  suspendForHidden() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeFromHidden() {
    if (this.ctx && this.unlocked && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      this.nextNoteTime = this.ctx.currentTime + 0.08;
    }
  }

  _startScheduler() {
    if (!this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.schedulerTimer = setInterval(() => this._scheduleNotes(), 45);
  }

  _scheduleNotes() {
    if (!this.ctx || !this.musicPlaying || this.ctx.state !== 'running') return;
    const score = STAGE_SCORES[this.currentStyle] || STAGE_SCORES.sunstone;
    const stepDur = (60 / score.bpm) / 2; // 8th-note steps

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      this._playStep(score, this.stepIndex, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % 32;
    }
  }

  _playStep(score, step, time, stepDur) {
    const barStep = step % 16;
    const chordIdx = Math.floor(barStep / 4) % score.chords.length;

    // Warm soft pad on chord changes
    if (barStep % 4 === 0) {
      const chord = score.chords[chordIdx];
      for (let i = 0; i < chord.length; i++) {
        this._synthPad(MIDI_TO_HZ(chord[i]), time, stepDur * 3.8, 0.055);
      }
    }

    // Bass pulse
    const bassMidi = score.bass[barStep];
    if (bassMidi > 0) {
      this._synthBass(MIDI_TO_HZ(bassMidi), time, stepDur * 1.4, 0.14);
    }

    // Melodic voice (alternate phrase variation on second half of 32-step cycle)
    let melMidi = score.melody[barStep];
    if (melMidi > 0) {
      if (step >= 16 && barStep % 4 === 2) melMidi += 2;
      this._synthLead(score.leadVoice, MIDI_TO_HZ(melMidi), time, stepDur * 1.65, 0.13);
    }

    // Gentle acoustic brush/woodblock pulse (tightens when timer < 20s!)
    if (barStep % 2 === 0 || this.urgentMode) {
      const accent = barStep % 4 === 0 ? 1.0 : 0.45;
      this._synthPerc(time, (this.urgentMode ? 0.095 : 0.042) * accent, this.urgentMode && barStep % 2 === 1);
    }
  }

  _synthLead(voice, freq, time, dur, amp) {
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    if (voice === 'marimba') {
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 4, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, time);
    } else if (voice === 'oud') {
      osc.type = 'triangle';
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq * 2, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1700, time);
      filter.frequency.exponentialRampToValueAtTime(420, time + dur);
    } else if (voice === 'glass' || voice === 'bell') {
      osc.type = 'sine';
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.002, time);
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(220, time);
    } else {
      // Celesta
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, time);
    }

    osc.frequency.setValueAtTime(freq, time);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = voice === 'oud' ? 0.22 : 0.18;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    osc2.connect(overtoneGain).connect(filter);
    filter.connect(gain).connect(this.musicGain);

    osc.start(time);
    osc2.start(time);
    osc.stop(time + dur + 0.04);
    osc2.stop(time + dur + 0.04);
  }

  _synthPad(freq, time, dur, amp) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(this.urgentMode ? 1200 : 780, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.24);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter).connect(gain).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  _synthBass(freq, time, dur, amp) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  _synthPerc(time, amp, highWood = false) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(highWood ? 920 : 540, time);
    osc.frequency.exponentialRampToValueAtTime(highWood ? 480 : 210, time + 0.045);
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
    osc.connect(gain).connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.06);
  }

  // --------------------------------------------------------------------------
  // Crisp Event Sound Effects (Zero External Files)
  // --------------------------------------------------------------------------
  playFind(streak = 1, isMarco = false) {
    if (!this.ctx || !this.unlocked) return;
    this.duckMusic(isMarco ? 0.55 : 0.26, 0.45);
    const now = this.ctx.currentTime;
    const transpose = Math.min(streak - 1, 4) * 2;
    const notes = isMarco ? [69, 73, 76, 81, 85] : [72, 76, 79, 84];
    notes.forEach((n, idx) => {
      const t = now + idx * (isMarco ? 0.068 : 0.055);
      const jitter = 1 + (this.rng() - 0.5) * 0.012;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      const f = MIDI_TO_HZ(n + transpose) * jitter;
      osc.frequency.setValueAtTime(f, t);
      osc2.frequency.setValueAtTime(f * 2, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(isMarco ? 0.26 : 0.2, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (isMarco ? 0.65 : 0.42));
      osc.connect(g);
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.25;
      osc2.connect(g2).connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.7);
      osc2.stop(t + 0.7);
    });
  }

  playMisclick(isDecoy = false) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const jitter = 1 + (this.rng() - 0.5) * 0.08;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isDecoy ? 'triangle' : 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isDecoy ? 780 : 480, now);

    osc.frequency.setValueAtTime((isDecoy ? 290 : 195) * jitter, now);
    osc.frequency.exponentialRampToValueAtTime((isDecoy ? 145 : 92) * jitter, now + 0.2);

    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(filter).connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playUiMove() {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640 + this.rng() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.04);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playUiConfirm() {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    [660, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      g.gain.setValueAtTime(0.14, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 0.14);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.16);
    });
  }

  playTick(urgent = false) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 1120 : 840, now);
    g.gain.setValueAtTime(urgent ? 0.15 : 0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playStageClear() {
    if (!this.ctx || !this.unlocked) return;
    this.duckMusic(0.95, 0.35);
    const now = this.ctx.currentTime;
    const notes = [62, 66, 69, 74, 78, 86];
    notes.forEach((m, i) => {
      const t = now + i * 0.082;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(MIDI_TO_HZ(m), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  }

  playGameOver() {
    if (!this.ctx || !this.unlocked) return;
    this.duckMusic(0.9, 0.3);
    const now = this.ctx.currentTime;
    const notes = [67, 65, 62, 58];
    notes.forEach((m, i) => {
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(MIDI_TO_HZ(m), t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g).connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}
