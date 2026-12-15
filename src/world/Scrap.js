import Phaser from 'phaser';
import { TS } from '../display.js';

/**
 * Morceaux de ferraille au sol : ils jaillissent d'une ressource détruite ou d'un Rampeur tué,
 * puis sont aspirés par le héros quand il passe à proximité (aimant).
 */
export class Scrap {
  constructor(scene, cfg) {
    this.scene = scene;
    this.cfg = cfg;
    this.pool = scene.add.group({ classType: Phaser.GameObjects.Image, maxSize: cfg.poolSize });
    this.total = 0;
  }

  drop(x, y, amount, spreadFrom = 0) {
    if (amount <= 0) return;
    const pieces = Math.min(amount, this.cfg.maxPiecesPerDrop);
    const base = Math.floor(amount / pieces);
    let extra = amount - base * pieces;
    for (let i = 0; i < pieces; i++) {
      const value = base + (extra-- > 0 ? 1 : 0);
      const p = this.pool.get(x, y, 'scrap', Phaser.Math.Between(0, 2));
      if (!p) { this.total += value; continue; } // pool plein : on compte directement
      p.setActive(true).setVisible(true).setDepth(7.5).setAlpha(1).setScale(1 / TS);
      p.value = value;
      p.speed = 0;
      p.collectableAt = this.scene.time.now + 250;
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const d = spreadFrom + Phaser.Math.FloatBetween(8, this.cfg.dropSpread);
      this.scene.tweens.add({
        targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, duration: 260, ease: 'Quad.easeOut',
      });
      // Petit scintillement pour rester visible
      this.scene.tweens.add({ targets: p, scale: 1.25 / TS, duration: 500, yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 500) });
    }
  }

  update(time, delta, hero, magnetMult = 1) {
    const { pickupRadius, magnetSpeed, magnetAcceleration } = this.cfg;
    const magnetRadius = this.cfg.magnetRadius * magnetMult;
    const dt = delta / 1000;
    this.pool.getChildren().forEach((p) => {
      if (!p.active || time < p.collectableAt) return;
      const d = Phaser.Math.Distance.Between(p.x, p.y, hero.x, hero.y);
      if (d < pickupRadius) {
        this.total += p.value;
        this.scene.tweens.killTweensOf(p);
        this.pool.killAndHide(p);
        return;
      }
      if (d < magnetRadius || p.speed > 0) {
        this.scene.tweens.killTweensOf(p);
        p.speed = Math.min(magnetSpeed * 2, p.speed + magnetAcceleration * dt) || magnetSpeed * 0.3;
        const a = Phaser.Math.Angle.Between(p.x, p.y, hero.x, hero.y);
        p.x += Math.cos(a) * Math.max(p.speed, magnetSpeed * 0.3) * dt;
        p.y += Math.sin(a) * Math.max(p.speed, magnetSpeed * 0.3) * dt;
      }
    });
  }
}
