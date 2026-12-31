const files = { choose: 'choose.mp3', shake: 'shake.mp3', slip: 'slip.mp3', open: 'open.mp3' };

export class Effects {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.context = null;
    this.loading = null;
    this.active = new Set();
    this.generation = 0;
  }

  unlock() {
    if (!this.enabled) return Promise.resolve();
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return Promise.resolve();
    try {
      this.context ||= new Audio();
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      this.loading ||= Promise.all(Object.entries(files).map(async ([name, filename]) => {
        try {
          const response = await fetch(new URL(`./assets/sounds/${filename}`, import.meta.url));
          if (!response.ok) return [name, null];
          return [name, await this.context.decodeAudioData(await response.arrayBuffer())];
        } catch { return [name, null]; }
      })).then(entries => Object.fromEntries(entries));
      return this.loading;
    } catch { return Promise.resolve(); }
  }

  async play(name) {
    if (!this.enabled) return;
    const generation = this.generation;
    const buffers = await this.unlock();
    if (!this.enabled || generation !== this.generation || !buffers?.[name] || this.context?.state !== 'running') return;
    const source = this.context.createBufferSource();
    const volume = this.context.createGain();
    volume.gain.value = 0.28;
    source.buffer = buffers[name];
    source.connect(volume).connect(this.context.destination);
    source.onended = () => { this.active.delete(source); source.disconnect(); volume.disconnect(); };
    this.active.add(source);
    source.start();
  }

  stop() {
    this.generation++;
    for (const source of this.active) { try { source.stop(); } catch {} }
    this.active.clear();
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }
}
