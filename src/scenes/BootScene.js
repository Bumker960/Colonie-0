import Phaser from 'phaser';
import BALANCE from '../config/balance.json';

// Génère des textures simples (placeholders) pour éviter toute dépendance à des assets.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);

    // Héros : disque vert + canon
    const hr = BALANCE.hero.radius;
    g.fillStyle(0x6fd08c).fillCircle(hr + 10, hr + 10, hr);
    g.fillStyle(0x2f6b45).fillCircle(hr + 10, hr + 10, hr * 0.55);
    g.fillStyle(0xd8f5e0).fillRect(hr + 10, hr + 10 - 4, hr + 10, 8);
    g.generateTexture('hero', (hr + 10) * 2, (hr + 10) * 2);
    g.clear();

    // Rampeur : corps violacé segmenté + yeux
    const rr = BALANCE.rampeur.radius;
    const s = rr * 2 + 8;
    g.fillStyle(0x7a3b5e).fillEllipse(s / 2 - 6, s / 2, rr * 1.4, rr * 1.4);
    g.fillStyle(0xa34d7c).fillCircle(s / 2 + 2, s / 2, rr * 0.85);
    g.fillStyle(0xffd34d).fillCircle(s / 2 + rr * 0.55, s / 2 - 5, 3).fillCircle(s / 2 + rr * 0.55, s / 2 + 5, 3);
    g.generateTexture('rampeur', s, s);
    g.clear();

    // Projectile
    const br = BALANCE.weapon.bulletRadius;
    g.fillStyle(0xfff2a8).fillCircle(br, br, br);
    g.generateTexture('bullet', br * 2, br * 2);
    g.clear();

    // Tuile de sol
    g.fillStyle(0x121a21).fillRect(0, 0, 64, 64);
    g.lineStyle(1, 0x1b2731).strokeRect(0, 0, 64, 64);
    g.generateTexture('ground', 64, 64);
    g.destroy();

    this.scene.start('Game');
  }
}
