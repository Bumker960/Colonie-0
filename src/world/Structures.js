import Phaser from 'phaser';
import { TS } from '../display.js';

const TEXTURES = { mur: 'st-mur', mitrailleuse: 'st-tourelle' };

/**
 * Constructions posées avec la ferraille : murs et tourelles Mitrailleuse.
 * - Mode construction : un fantôme (vert = possible, rouge = impossible) se place sur une grille,
 *   sous le doigt du joueur (ou devant le héros), dans la zone autour du générateur.
 * - Le coût d'une construction augmente avec le nombre déjà posé, et leur nombre peut être plafonné.
 * - Les Rampeurs qui butent sur une construction la rongent ; le héros peut la réparer.
 * - Les tourelles visent seules le Rampeur éveillé le plus proche à portée.
 * Les balles passent par-dessus les constructions.
 */
export class Structures {
  constructor(scene, types, build, base) {
    this.scene = scene;
    this.types = types;
    this.build = build;
    this.base = base;
    this.group = scene.physics.add.staticGroup();
    this.mode = false;
    this.selected = 'mur';
    this.placement = { x: 0, y: 0, ok: false, reason: '' };

    this.bars = scene.add.graphics().setDepth(23);
    this.area = scene.add.graphics().setDepth(6).setVisible(false);
    this.ghost = scene.add.image(0, 0, TEXTURES.mur).setDepth(23).setAlpha(0.6).setVisible(false).setScale(1 / TS);
    this.cell = scene.add.image(0, 0, 'build-cell').setDepth(23).setVisible(false).setScale(1 / TS);
    this.range = scene.add.graphics().setDepth(6).setVisible(false);
  }

  get list() { return this.group.getChildren(); }
  count(type) { return this.list.filter((z) => z.st.type === type).length; }
  // Coût du prochain exemplaire (augmente avec le nombre déjà posé)
  cost(type) {
    const t = this.types[type];
    return t.cost + (t.costIncreasePerBuilt || 0) * this.count(type);
  }
  isMaxed(type) {
    const max = this.types[type].maxCount;
    return max !== undefined && this.count(type) >= max;
  }
  canAfford(type) { return this.scene.scrap.total >= this.cost(type); }
  canBuildNow() { return this.build.allowAtNight || this.scene.state === 'day'; }

  // ---------- Mode construction ----------
  setMode(on) {
    this.mode = on && this.canBuildNow();
    this.cursor = null;
    [this.ghost, this.cell, this.area].forEach((o) => o.setVisible(this.mode));
    this.range.setVisible(false);
    if (this.mode) this.drawArea();
  }

  select(type) {
    this.selected = type;
    this.ghost.setTexture(TEXTURES[type]);
  }

  drawArea() {
    const r = this.build.maxDistanceFromGenerator;
    this.area.clear()
      .fillStyle(0x5fd6ff, 0.06).fillCircle(this.base.x, this.base.y, r)
      .lineStyle(2, 0x5fd6ff, 0.35).strokeCircle(this.base.x, this.base.y, r);
  }

  snap(x, y) {
    const g = this.build.gridSize;
    return {
      x: this.base.x + Math.round((x - this.base.x) / g) * g,
      y: this.base.y + Math.round((y - this.base.y) / g) * g,
    };
  }

  // Position visée au doigt (coordonnées du monde) ; null = devant le héros
  setCursor(x, y) {
    this.cursor = { x, y };
  }

  // Calcule l'emplacement visé et s'il est valide
  updatePlacement(hero, aim) {
    const t = this.types[this.selected];
    const p = this.cursor
      ? this.snap(this.cursor.x, this.cursor.y)
      : this.snap(hero.x + aim.x * this.build.placeDistance, hero.y + aim.y * this.build.placeDistance);
    let reason = '';
    const dGen = Phaser.Math.Distance.Between(p.x, p.y, this.base.x, this.base.y);
    if (this.isMaxed(this.selected)) reason = `Maximum atteint (${t.maxCount} ${t.name}s)`;
    else if (dGen > this.build.maxDistanceFromGenerator) reason = 'Trop loin du générateur';
    else if (this.isOccupied(p.x, p.y, t.size)) reason = 'Emplacement occupé';
    else if (!this.canAfford(this.selected)) reason = 'Pas assez de ferraille';
    this.placement = { x: p.x, y: p.y, ok: !reason, reason };

    this.ghost.setPosition(p.x, p.y).setTint(reason ? 0xff5050 : 0x7dff9a);
    this.cell.setPosition(p.x, p.y).setTint(reason ? 0xff5050 : 0x7dff9a);
    if (this.selected === 'mitrailleuse') {
      this.range.setVisible(true).clear().lineStyle(1.5, 0xffc857, 0.5).strokeCircle(p.x, p.y, t.range);
    } else {
      this.range.setVisible(false);
    }
  }

  isOccupied(x, y, size) {
    const s = this.scene;
    const half = size / 2;
    const circleHits = (cx, cy, r) => Math.abs(cx - x) < half + r && Math.abs(cy - y) < half + r;
    if (circleHits(this.base.x, this.base.y, s.generator.body.radius)) return true;
    if (circleHits(s.hero.x, s.hero.y, s.hero.body.radius)) return true;
    if (this.list.some((z) => Math.abs(z.x - x) < (half + z.st.size / 2) - 1 && Math.abs(z.y - y) < (half + z.st.size / 2) - 1)) return true;
    if (s.resources.group.getChildren().some((z) => circleHits(z.x, z.y, z.res.radius))) return true;
    return s.rampeurs.getChildren().some((r) => r.active && circleHits(r.x, r.y, r.body.radius));
  }

  confirm() {
    if (!this.mode || !this.placement.ok) return false;
    this.scene.scrap.total -= this.cost(this.selected);
    this.place(this.selected, this.placement.x, this.placement.y);
    return true;
  }

  place(type, x, y) {
    const t = this.types[type];
    const sprite = this.scene.add.image(x, y, TEXTURES[type]).setDepth(7).setScale(1 / TS);
    const zone = this.scene.add.zone(x, y, t.size, t.size);
    this.group.add(zone);
    zone.st = { type, hp: t.hp, maxHp: t.hp, size: t.size, sprite, head: null, nextShot: 0, angle: -Math.PI / 2 };
    if (type === 'mitrailleuse') {
      zone.st.head = this.scene.add.image(x, y, 'st-tourelle-tete').setDepth(9).setScale(1 / TS).setRotation(zone.st.angle);
    }
    // Petit effet de pose
    [sprite, zone.st.head].filter(Boolean).forEach((o) => {
      o.setScale(1.25 / TS);
      this.scene.tweens.add({ targets: o, scale: 1 / TS, duration: 160, ease: 'Back.easeOut' });
    });
    return zone;
  }

  // ---------- Dégâts et réparation ----------
  damage(zone, amount) {
    const st = zone.st;
    if (!st || st.hp <= 0) return;
    st.hp -= amount;
    st.sprite.setTint(0xff6b6b);
    this.scene.time.delayedCall(80, () => st.sprite.active && st.sprite.clearTint());
    if (st.hp <= 0) this.destroy(zone);
  }

  destroy(zone) {
    const { st } = zone;
    this.scene.resources.burst(zone.x, zone.y, st.size / 2);
    st.sprite.destroy();
    if (st.head) st.head.destroy();
    this.group.remove(zone, true, true);
  }

  repairCost(st) {
    const missing = (st.maxHp - st.hp) / st.maxHp;
    return Math.max(1, Math.ceil(missing * this.types[st.type].cost * this.build.repairCostRatio));
  }

  // Construction abîmée la plus proche du héros, à portée de réparation
  repairTarget() {
    const h = this.scene.hero;
    let best = null;
    let bd = this.build.repairRange;
    this.list.forEach((z) => {
      if (z.st.hp >= z.st.maxHp) return;
      const d = Phaser.Math.Distance.Between(h.x, h.y, z.x, z.y);
      if (d < bd) { bd = d; best = z; }
    });
    return best;
  }

  repair() {
    const z = this.repairTarget();
    if (!z) return false;
    const c = this.repairCost(z.st);
    if (this.scene.scrap.total < c) return false;
    this.scene.scrap.total -= c;
    z.st.hp = z.st.maxHp;
    z.st.sprite.setTint(0x7dff9a);
    this.scene.time.delayedCall(150, () => z.st.sprite.active && z.st.sprite.clearTint());
    return true;
  }

  // ---------- Mise à jour ----------
  update(time, delta) {
    const s = this.scene;
    if (this.mode && !this.canBuildNow()) this.setMode(false);
    if (this.mode) this.updatePlacement(s.hero, s.aim);
    this.updateTurrets(time, delta);
    // Bonus Auto-réparation
    const regen = s.mods.autoRepair * (delta / 1000);
    if (regen > 0) this.list.forEach((z) => { z.st.hp = Math.min(z.st.maxHp, z.st.hp + regen); });
    this.drawBars();
  }

  updateTurrets(time, delta) {
    const t = this.types.mitrailleuse;
    const range2 = t.range * t.range;
    const turn = Phaser.Math.DegToRad(t.turnSpeedDeg) * (delta / 1000);
    this.list.forEach((z) => {
      const st = z.st;
      if (st.type !== 'mitrailleuse') return;
      let target = null;
      let bd = range2;
      this.scene.rampeurs.getChildren().forEach((r) => {
        if (!r.active || (r.guard && !r.guard.awake)) return;
        const d = Phaser.Math.Distance.Squared(z.x, z.y, r.x, r.y);
        if (d < bd) { bd = d; target = r; }
      });
      if (!target) return;
      const want = Phaser.Math.Angle.Between(z.x, z.y, target.x, target.y);
      st.angle = Phaser.Math.Angle.RotateTo(st.angle, want, turn);
      st.head.setRotation(st.angle);
      const aligned = Math.abs(Phaser.Math.Angle.Wrap(want - st.angle)) < 0.2;
      if (aligned && time >= st.nextShot) {
        st.nextShot = time + t.fireRateMs;
        const side = (st.alt = !st.alt) ? 4 : -4; // canons alternés
        const bx = z.x + Math.cos(st.angle) * 26 + Math.cos(st.angle + Math.PI / 2) * side;
        const by = z.y + Math.sin(st.angle) * 26 + Math.sin(st.angle + Math.PI / 2) * side;
        const dmg = t.damage * this.scene.mods.turretDamageMult;
        this.scene.spawnBullet(bx, by, st.angle, dmg, t.bulletSpeed, (t.range / t.bulletSpeed) * 1000 + 80);
      }
    });
  }

  // Barres de vie au-dessus des constructions abîmées
  drawBars() {
    const g = this.bars.clear();
    this.list.forEach((z) => {
      const st = z.st;
      if (st.hp >= st.maxHp) return;
      const w = 30;
      const x = z.x - w / 2;
      const y = z.y - st.size / 2 - 9;
      const ratio = Math.max(0, st.hp / st.maxHp);
      g.fillStyle(0x000000, 0.6).fillRect(x, y, w, 5);
      g.fillStyle(ratio > 0.5 ? 0x9be36b : ratio > 0.25 ? 0xffc857 : 0xff6b6b, 1).fillRect(x, y, w * ratio, 5);
    });
  }
}
