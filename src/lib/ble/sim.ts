/** Simulation for testing without a device. Behaviour unchanged from prototype/app.js. */
import { clamp, now, speedFromPower } from '../format';
import { simCurve } from '../analysis/curve';
import { conn } from './conn';
import { dataIn, dev } from './device';

export interface SimTarget { active(): boolean; target(): { watt: number; spm: number } }

export const sim = {
  level: 1.0, running: false, dist: 0, strokes: 0, timer: null as ReturnType<typeof setInterval> | null, nextStroke: 0, lastT: 0, curP: 0,
  game: { active: () => false, target: () => ({ watt: 60, spm: 20 }) } as SimTarget,
  /** pass on the force curve (forcesIn) */
  onForces: (_f: number[]) => {},
  onLevel: () => {},
  start() {
    dev.source = 'sim'; dev.connected = true; this.running = true;
    this.lastT = now(); this.nextStroke = now() + 1500;
    conn.set('sim', true);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.step(), 100);
    this.onLevel();
  },
  up() { this.level = Math.min(1.6, this.level + 0.1); this.onLevel(); },
  down() { this.level = Math.max(0.4, this.level - 0.1); this.onLevel(); },
  /** simulated effort in % of the target */
  levelPct() { return Math.round(this.level * 100); },
  step() {
    const t = now(), dt = (t - this.lastT) / 1000; this.lastT = t;
    const active = this.game.active();
    const tgt = this.game.target();
    if (active && t >= this.nextStroke) {
      const p = Math.max(5, tgt.watt * this.level * (0.92 + Math.random() * 0.16));
      const spm = Math.max(12, tgt.spm + (Math.random() * 2 - 1) + (this.level - 1) * 6);
      const cyc = 60 / spm, drive = clamp(cyc * 0.36, 0.45, 1.0);
      this.curP = p; this.strokes++;
      this.nextStroke = t + cyc * 1000;
      const strokes = this.strokes, dist = this.dist;
      setTimeout(() => {
        dataIn({ power: p, drive, recovery: cyc - drive });
        this.onForces(simCurve(p, cyc));
        dataIn({ strokes, distance: dist });
      }, drive * 1000);
    }
    if (active || this.curP > 0) {
      if (!active || t - this.nextStroke > 3000) this.curP *= 0.97;
      this.dist += speedFromPower(this.curP) * dt;
    }
    if (Math.floor(t / 1000) !== Math.floor((t - dt * 1000) / 1000)) dataIn({ distance: this.dist });
  },
};
