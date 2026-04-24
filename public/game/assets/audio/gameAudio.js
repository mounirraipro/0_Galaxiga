(function () {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  const GameAudio = {
    ctx: null,
    master: null,
    musicBus: null,
    sfxBus: null,
    unlocked: false,
    prologueTimer: null,
    battleTimer: null,
    beatStep: 0,
    lastPlayed: Object.create(null),

    ensure() {
      if (this.ctx || !AudioContextClass) return this.ctx;

      this.ctx = new AudioContextClass();
      this.master = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.musicBus.gain.value = 0.5;
      this.sfxBus.gain.value = 0.82;
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(this.ctx.destination);
      return this.ctx;
    },

    unlock() {
      const ctx = this.ensure();
      if (!ctx) return Promise.resolve(false);

      const resume = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
      return resume.then(() => {
        this.unlocked = true;
        const amp = ctx.createGain();
        const osc = ctx.createOscillator();
        amp.gain.value = 0.0001;
        osc.frequency.value = 40;
        osc.connect(amp);
        amp.connect(this.master);
        osc.start();
        osc.stop(ctx.currentTime + 0.02);
        return true;
      }).catch(() => false);
    },

    tone({ freq, duration = 0.1, type = 'sine', gain = 0.05, slideTo = null, bus = 'sfx', delay = 0 }) {
      const ctx = this.ensure();
      if (!ctx || !this.unlocked) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      const out = bus === 'music' ? this.musicBus : this.sfxBus;

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo && slideTo > 0) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      amp.gain.setValueAtTime(0.0001, now);
      amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(amp);
      amp.connect(out);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    },

    noise({ duration = 0.18, gain = 0.05, bus = 'sfx' }) {
      const ctx = this.ensure();
      if (!ctx || !this.unlocked) return;

      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.8);
      }

      const src = ctx.createBufferSource();
      const amp = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      src.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.value = 1700;
      amp.gain.value = gain;
      src.connect(filter);
      filter.connect(amp);
      amp.connect(bus === 'music' ? this.musicBus : this.sfxBus);
      src.start();
    },

    play(name, cooldownMs = 0) {
      const now = performance.now();
      if (cooldownMs && this.lastPlayed[name] && now - this.lastPlayed[name] < cooldownMs) return;
      this.lastPlayed[name] = now;

      this.unlock().then((ready) => {
        if (!ready) return;
        this.playNow(name);
      });
    },

    playNow(name) {
      if (name === 'story') {
        this.tone({ freq: 420, duration: 0.09, type: 'triangle', gain: 0.035, slideTo: 680 });
        this.tone({ freq: 840, duration: 0.16, type: 'sine', gain: 0.022, slideTo: 520, delay: 0.02 });
      } else if (name === 'start') {
        this.tone({ freq: 150, duration: 0.18, type: 'sawtooth', gain: 0.045, slideTo: 360 });
        this.tone({ freq: 720, duration: 0.24, type: 'triangle', gain: 0.034, slideTo: 1220, delay: 0.07 });
      } else if (name === 'shot') {
        this.tone({ freq: 780, duration: 0.055, type: 'square', gain: 0.012, slideTo: 1200 });
      } else if (name === 'enemyShot') {
        this.tone({ freq: 210, duration: 0.08, type: 'sawtooth', gain: 0.016, slideTo: 145 });
      } else if (name === 'hit') {
        this.tone({ freq: 170, duration: 0.09, type: 'triangle', gain: 0.03, slideTo: 90 });
        this.noise({ duration: 0.08, gain: 0.016 });
      } else if (name === 'pickup') {
        this.tone({ freq: 620, duration: 0.075, type: 'sine', gain: 0.032, slideTo: 930 });
        this.tone({ freq: 980, duration: 0.08, type: 'sine', gain: 0.024, slideTo: 1240, delay: 0.055 });
      } else if (name === 'bomb') {
        this.tone({ freq: 56, duration: 0.48, type: 'sine', gain: 0.09, slideTo: 28 });
        this.tone({ freq: 720, duration: 0.035, type: 'square', gain: 0.045, slideTo: 1800 });
        this.tone({ freq: 118, duration: 0.22, type: 'sawtooth', gain: 0.052, slideTo: 44, delay: 0.035 });
        this.noise({ duration: 0.16, gain: 0.08 });
        this.noise({ duration: 0.55, gain: 0.038, bus: 'music' });
      } else if (name === 'explosion') {
        this.tone({ freq: 95, duration: 0.24, type: 'sawtooth', gain: 0.048, slideTo: 36 });
        this.tone({ freq: 520, duration: 0.025, type: 'square', gain: 0.024, slideTo: 1100 });
        this.noise({ duration: 0.18, gain: 0.045 });
      } else if (name === 'damage') {
        this.tone({ freq: 95, duration: 0.22, type: 'square', gain: 0.044, slideTo: 58 });
      }
    },

    startPrologueMusic() {
      this.unlock().then((ready) => {
        if (!ready || this.prologueTimer) return;
        this.stopBattleMusic();
        this.beatStep = 0;
        this.prologueTimer = window.setInterval(() => {
          const step = this.beatStep++ % 8;
          this.tone({
            freq: step === 0 ? 92 : step === 4 ? 116 : 138,
            duration: step === 0 ? 0.22 : 0.09,
            type: 'sine',
            gain: step === 0 ? 0.04 : 0.018,
            slideTo: step === 0 ? 52 : 180,
            bus: 'music'
          });
          if (step === 2 || step === 6) {
            this.tone({ freq: 440, duration: 0.05, type: 'triangle', gain: 0.014, slideTo: 660, bus: 'music' });
          }
        }, 520);
      });
    },

    stopPrologueMusic() {
      if (!this.prologueTimer) return;
      window.clearInterval(this.prologueTimer);
      this.prologueTimer = null;
    },

    startBattleMusic() {
      this.unlock().then((ready) => {
        if (!ready || this.battleTimer) return;
        this.stopPrologueMusic();
        let step = 0;
        this.battleTimer = window.setInterval(() => {
          const pos = step++ % 16;
          if (pos % 4 === 0) this.tone({ freq: 82, duration: 0.09, type: 'sine', gain: 0.024, slideTo: 58, bus: 'music' });
          if (pos === 3 || pos === 7 || pos === 11 || pos === 15) this.noise({ duration: 0.035, gain: 0.012, bus: 'music' });
          if (pos === 6 || pos === 14) this.tone({ freq: 330, duration: 0.045, type: 'triangle', gain: 0.01, slideTo: 440, bus: 'music' });
        }, 185);
      });
    },

    stopBattleMusic() {
      if (!this.battleTimer) return;
      window.clearInterval(this.battleTimer);
      this.battleTimer = null;
    }
  };

  ['pointerdown', 'touchstart', 'keydown'].forEach((eventName) => {
    window.addEventListener(eventName, () => GameAudio.unlock(), { capture: true, passive: true });
  });

  window.GAME_AUDIO = GameAudio;
})();
