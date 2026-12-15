import Phaser from 'phaser';
import { TS } from '../display.js';

const TEXTURES = {
  rocher: 'res-rocher',
  carcasse: 'res-carcasse',
  epave: 'res-epave',
  grosseEpave: 'res-grosse',
};

/**
 * Rochers, carcasses et épaves à détruire au tir pour récolter de la ferraille.
 * Placés au hasard à chaque partie, par anneaux autour du générateur :
 * peu de ferraille près de la base, les grosses épaves (gardées) loin.
 * Ils bloquent le héros et les balles, mais pas les Rampeurs (pas de recherche de chemin).
 */
export class Resources {
  constructor(scene, cfg, world, base) {
    this.scene = scene;
    this.cfg = cfg;
    this.world = world;
    this.base = base;
    this.group = scene.physics.add.staticGroup();
  }

  placeInitial() {
    Object.entries(this.cfg.types).forEach(([type, t]) => {
      for (let i = 0; i < t.count; i++) this.place(type);
    });
  }

  // Nouvelles ressources à l'aube (hors de l'écran du joueur)
  placeNewDay() {
    Object.entries(this.cfg.newPerDay).forEach(([type, n]) => {
      for (let i = 0; i < n; i++) this.place(type, true);
    });
  }

  findSpot(t, avoidView) {
    const view = this.scene.cameras.main.worldView;
    const margin = 110 + t.radius;
    for (let attempt = 0; attempt < 40; attempt++) {
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const d = Phaser.Math.FloatBetween(t.minDistance, t.maxDistance);
      const x = this.base.x + Math.cos(a) * d;
      const y = this.base.y + Math.sin(a) * d;
      if (x < margin || y < margin || x > this.world.width - margin || y > this.world.height - margin) continue;
      if (avoidView && view.contains(x, y)) continue;
      const tooClose = this.group.getChildren().some((z) =>
        Phaser.Math.Distance.Between(x, y, z.x, z.y) < this.cfg.minSpacing + z.res.radius + t.radius);
      if (!tooClose) return { x, y };
    }
    return null;
  }

  place(type, avoidView = false) {
    const t = this.cfg.types[type];
    const spot = this.findSpot(t, avoidView);
    if (!spot) return null;
    const { x, y } = spot;
    const sprite = this.scene.add.image(x, y, TEXTURES[type]).setDepth(7).setScale(1 / TS)
      .setRotation(type === 'grosseEpave' ? Phaser.Math.FloatBetween(-0.4, 0.4) : Phaser.Math.FloatBetween(0, Math.PI * 2));
    const zone = this.scene.add.zone(x, y, t.radius * 2, t.radius * 2);
    this.group.add(zone);
    zone.body.setCircle(t.radius);
    zone.res = { type, hp: t.hp, scrap: t.scrap, radius: t.radius, sprite };
    if (t.guards) this.scene.spawnGuards(x, y, t.guards, t.radius);
    return zone;
  }

  hit(zone, damage) {
    const res = zone.res;
    if (!res || res.hp <= 0) return;
    res.hp -= damage;
    const s = res.sprite;
    s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(50, () => s.active && s.clearTint());
    if (res.hp <= 0) this.destroy(zone);
  }

  destroy(zone) {
    const { res } = zone;
    this.scene.scrap.drop(zone.x, zone.y, res.scrap, res.radius);
    this.burst(zone.x, zone.y, res.radius);
    this.scene.cameras.main.shake(80, res.type === 'grosseEpave' ? 0.008 : 0.004);
    res.sprite.destroy();
    this.group.remove(zone, true, true);
  }

  // Éclats qui volent quand une ressource se brise
  burst(x, y, radius) {
    const n = 5 + Math.round(radius / 10);
    for (let i = 0; i < n; i++) {
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const d = radius + Phaser.Math.Between(10, 40);
      const bit = this.scene.add.image(x, y, 'debris', Phaser.Math.Between(0, 2)).setDepth(9)
        .setScale(Phaser.Math.FloatBetween(0.4, 0.8) / TS).setRotation(a);
      this.scene.tweens.add({
        targets: bit, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, angle: bit.angle + 180,
        duration: 450, ease: 'Quad.easeOut', onComplete: () => bit.destroy(),
      });
    }
  }
}
