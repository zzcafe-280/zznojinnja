import { pickFortune } from './core.mjs';

// One draw per loaded page. Reloading creates a new instance; navigation does not.
export class OmikujiDraw {
  constructor(random = () => Math.random()) {
    this.random = random;
    this.phase = 'choose';
    this.box = null;
    this.result = null;
  }

  choose(box) {
    if (!['choose', 'ready'].includes(this.phase) || !['ume', 'matsu', 'tsuki'].includes(box)) return false;
    this.box = box;
    this.phase = 'ready';
    return true;
  }

  draw() {
    if (this.phase !== 'ready') return false;
    this.result = pickFortune(this.random);
    this.phase = 'shaking';
    return true;
  }

  settle() {
    if (this.phase !== 'shaking') return false;
    this.phase = 'sealed';
    return true;
  }

  open() {
    if (this.phase !== 'sealed') return false;
    this.phase = 'opening';
    return true;
  }

  finish() {
    if (this.phase !== 'opening') return false;
    this.phase = 'opened';
    return true;
  }
}
