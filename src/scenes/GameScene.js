import Phaser from 'phaser';
import BALANCE from '../config/balance.json';
import { VirtualJoystick } from '../input/VirtualJoystick.js';

const {
  world: W, hero: H, generator: G, weapon: WP, rampeur: R, nights: N, controls: C,
} = BALANCE;

const FONT = 'system-ui, sans-serif';

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.state = 'between'; // 'between' (pause entre deux nuits) | 'night' | 'over'
    this.night = 0;
    this.nightsSurvived = 0;
    this.kills = 0;

    this.physics.world.setBounds(0, 0, W.width, W.height);
    this.add.tileSprite(0, 0, W.width, W.height, 'ground').setOrigin(0);
    this.add.rectangle(W.width / 2, W.height / 2, W.width, W.height).setStrokeStyle(6, 0x3a4b57);

    // Générateur au centre de la carte
    this.generator = this.physics.add.staticImage(W.width / 2, W.height / 2, 'generator').setDepth(5);
    this.generator.body.setCircle(G.radius, this.generator.width / 2 - G.radius, this.generator.height / 2 - G.radius);
    this.generator.hp = G.maxHp;
    this.generatorHitAt = -Infinity;

    // Héros, juste à côté du générateur
    this.hero = this.physics.add.image(W.width / 2, W.height / 2 + G.radius + 60, 'hero').setDepth(10);
    this.hero.body.setCircle(H.radius, this.hero.width / 2 - H.radius, this.hero.height / 2 - H.radius);
    this.hero.setCollideWorldBounds(true);
    this.hero.hp = H.maxHp;
    this.heroInvulnerableUntil = 0;
    this.aim = new Phaser.Math.Vector2(0, -1);

    // Pools (réutilisation des objets)
    this.bullets = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: WP.poolSize });
    this.rampeurs = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: R.poolSize });
    this.puffs = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 40 });

    this.physics.add.overlap(this.bullets, this.rampeurs, this.onBulletHit, null, this);
    this.physics.add.collider(this.rampeurs, this.rampeurs);
    this.physics.add.collider(this.hero, this.generator);
    this.physics.add.collider(this.hero, this.rampeurs, (hero, r) => this.bite(r, 'hero'));
    this.physics.add.collider(this.generator, this.rampeurs, (gen, r) => this.bite(r, 'generator'));

    // Caméra
    this.cameras.main.setBounds(0, 0, W.width, W.height);
    this.cameras.main.startFollow(this.hero, true, 0.15, 0.15);

    // Contrôles
    this.moveStick = new VirtualJoystick(this, 'left', C);
    this.aimStick = new VirtualJoystick(this, 'right', C);
    this.keys = this.input.keyboard.addKeys('W,A,S,D,Z,Q,UP,DOWN,LEFT,RIGHT');
    this.lastShot = 0;

    this.createHud();

    // Première nuit
    this.nextNightAt = this.time.now + N.firstNightDelayMs;
    this.showBanner('Défends le générateur', 'La nuit tombe…');
  }

  update(time) {
    if (this.state === 'over') return;
    this.updateHero(time);
    this.updateShooting(time);
    this.updateBullets(time);
    this.updateRampeurs(time);
    this.updateNight(time);
    this.updateHud(time);
  }

  // ---------- Nuits ----------
  startNight(time) {
    this.night++;
    this.state = 'night';
    const n = this.night - 1;
    this.toSpawn = N.rampeursFirstNight + N.rampeursPerNight * n;
    this.spawnInterval = Math.max(N.spawnIntervalMinMs, N.spawnIntervalFirstNightMs - N.spawnIntervalDecayPerNightMs * n);
    this.nightHp = R.hp * (1 + N.hpBonusPerNight * n);
    this.nightSpeed = R.speed * (1 + N.speedBonusPerNight * n);
    this.nextSpawn = time;
    this.showBanner(`Nuit ${this.night}`, `${this.toSpawn} Rampeurs approchent`);
  }

  updateNight(time) {
    if (this.state === 'between') {
      if (time >= this.nextNightAt) this.startNight(time);
      return;
    }
    if (this.toSpawn > 0 && time >= this.nextSpawn) {
      this.nextSpawn = time + this.spawnInterval;
      this.spawnGroup();
    }
    if (this.toSpawn === 0 && this.rampeurs.countActive(true) === 0) {
      this.nightsSurvived = this.night;
      this.state = 'between';
      this.nextNightAt = time + N.pauseBetweenNightsMs;
      this.showBanner(`Nuit ${this.night} survécue`, 'Prochaine nuit dans quelques secondes');
    }
  }

  spawnGroup() {
    if (this.rampeurs.countActive(true) >= N.maxAlive) return;
    let angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const point = (a) => ({
      x: Phaser.Math.Clamp(this.generator.x + Math.cos(a) * N.spawnDistanceFromGenerator, R.radius, W.width - R.radius),
      y: Phaser.Math.Clamp(this.generator.y + Math.sin(a) * N.spawnDistanceFromGenerator, R.radius, W.height - R.radius),
    });
    let c = point(angle);
    // Évite de faire apparaître un groupe sous les yeux du héros
    if (this.cameras.main.worldView.contains(c.x, c.y)) c = point(angle + Math.PI);

    const n = Math.min(this.toSpawn, Phaser.Math.Between(N.groupSizeMin, N.groupSizeMax));
    for (let i = 0; i < n; i++) {
      const ok = this.spawnRampeur(
        Phaser.Math.Clamp(c.x + Phaser.Math.FloatBetween(-N.groupSpread, N.groupSpread), R.radius, W.width - R.radius),
        Phaser.Math.Clamp(c.y + Phaser.Math.FloatBetween(-N.groupSpread, N.groupSpread), R.radius, W.height - R.radius),
      );
      if (ok) this.toSpawn--;
    }
  }

  spawnRampeur(x, y) {
    const r = this.rampeurs.get(x, y, 'rampeur');
    if (!r) return false;
    r.setActive(true).setVisible(true).setDepth(8).clearTint().setAlpha(1).setScale(1);
    r.body.enable = true;
    r.body.reset(x, y);
    r.body.setCircle(R.radius, r.width / 2 - R.radius, r.height / 2 - R.radius);
    r.setCollideWorldBounds(true);
    r.hp = this.nightHp;
    r.speed = this.nightSpeed * (1 + Phaser.Math.FloatBetween(-R.speedVariance, R.speedVariance));
    r.stunUntil = 0;
    r.nextBite = 0;
    return true;
  }

  // ---------- Héros ----------
  updateHero(time) {
    const move = new Phaser.Math.Vector2(this.moveStick.value.x, this.moveStick.value.y);
    if (!this.moveStick.active) {
      const k = this.keys;
      move.x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.Q.isDown || k.LEFT.isDown ? 1 : 0);
      move.y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.Z.isDown || k.UP.isDown ? 1 : 0);
      if (move.lengthSq() > 1) move.normalize();
    }
    this.hero.setVelocity(move.x * H.speed, move.y * H.speed);
    if (move.lengthSq() > 0.01 && !this.isAiming()) this.aim.copy(move).normalize();
    // Clignote pendant l'invulnérabilité
    this.hero.setAlpha(time < this.heroInvulnerableUntil && Math.floor(time / 80) % 2 ? 0.35 : 1);
  }

  isAiming() {
    const p = this.input.activePointer;
    return this.aimStick.force > WP.aimDeadZone || (p.isDown && !p.wasTouch);
  }

  bite(rampeur, target) {
    const time = this.time.now;
    if (this.state === 'over' || time < rampeur.nextBite) return;
    rampeur.nextBite = time + R.biteCooldownMs;

    if (target === 'hero') {
      if (time < this.heroInvulnerableUntil) return;
      this.hero.hp = Math.max(0, this.hero.hp - R.damageToHero);
      this.heroInvulnerableUntil = time + H.invulnerableMs;
      this.cameras.main.shake(90, 0.006);
      this.cameras.main.flash(120, 120, 0, 0, false);
      if (this.hero.hp <= 0) this.gameOver('Le héros est mort');
    } else {
      this.generator.hp = Math.max(0, this.generator.hp - R.damageToGenerator);
      this.generatorHitAt = time;
      this.generator.setTint(0xff6b6b);
      this.time.delayedCall(80, () => this.generator.clearTint());
      if (this.generator.hp <= 0) this.gameOver('Le générateur est détruit');
    }
  }

  // ---------- Tir ----------
  updateShooting(time) {
    const p = this.input.activePointer;
    let firing = false;
    if (this.aimStick.force > WP.aimDeadZone) {
      this.aim.copy(this.aimStick.value).normalize();
      firing = true;
    } else if (p.isDown && !p.wasTouch) {
      const wp = p.positionToCamera(this.cameras.main);
      this.aim.set(wp.x - this.hero.x, wp.y - this.hero.y).normalize();
      firing = true;
    }
    this.hero.setRotation(this.aim.angle());
    if (firing && time - this.lastShot >= WP.fireRateMs) {
      this.lastShot = time;
      this.fire(time);
    }
  }

  fire(time) {
    const angle = this.aim.angle() + Phaser.Math.DegToRad(Phaser.Math.FloatBetween(-WP.spreadDeg, WP.spreadDeg));
    const muzzle = H.radius + 8;
    const x = this.hero.x + Math.cos(angle) * muzzle;
    const y = this.hero.y + Math.sin(angle) * muzzle;
    const b = this.bullets.get(x, y, 'bullet');
    if (!b) return; // pool épuisé
    b.setActive(true).setVisible(true).setDepth(9);
    b.body.enable = true;
    b.body.reset(x, y);
    b.body.setCircle(WP.bulletRadius);
    b.body.setVelocity(Math.cos(angle) * WP.bulletSpeed, Math.sin(angle) * WP.bulletSpeed);
    b.expireAt = time + WP.bulletLifetimeMs;
  }

  updateBullets(time) {
    this.bullets.getChildren().forEach((b) => {
      if (b.active && time >= b.expireAt) this.release(b);
    });
  }

  onBulletHit(bullet, rampeur) {
    if (!bullet.active || !rampeur.active) return;
    this.release(bullet);
    rampeur.hp -= WP.bulletDamage;
    if (rampeur.hp <= 0) {
      this.kill(rampeur);
      return;
    }
    const a = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, rampeur.x, rampeur.y);
    rampeur.body.setVelocity(Math.cos(a) * R.knockback, Math.sin(a) * R.knockback);
    rampeur.stunUntil = this.time.now + R.knockbackMs;
    rampeur.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(60, () => rampeur.active && rampeur.clearTint());
  }

  // ---------- Rampeurs ----------
  updateRampeurs(time) {
    const aggro2 = R.heroAggroRadius * R.heroAggroRadius;
    this.rampeurs.getChildren().forEach((r) => {
      if (!r.active || time < r.stunUntil) return;
      // Cible : le générateur, sauf si le héros passe tout près
      const target = Phaser.Math.Distance.Squared(r.x, r.y, this.hero.x, this.hero.y) < aggro2 ? this.hero : this.generator;
      const a = Phaser.Math.Angle.Between(r.x, r.y, target.x, target.y);
      r.body.setVelocity(Math.cos(a) * r.speed, Math.sin(a) * r.speed);
      r.setRotation(a);
    });
  }

  kill(rampeur) {
    this.kills++;
    const puff = this.puffs.get(rampeur.x, rampeur.y, 'rampeur');
    if (puff) {
      puff.setActive(true).setVisible(true).setDepth(7).setAlpha(1).setScale(1)
        .setTint(0xffc857).setTintMode(Phaser.TintModes.FILL);
      this.tweens.add({
        targets: puff, scale: 2, alpha: 0, duration: 220, ease: 'Quad.easeOut',
        onComplete: () => this.puffs.killAndHide(puff),
      });
    }
    this.cameras.main.shake(40, 0.002);
    this.release(rampeur);
  }

  release(obj) {
    obj.body.stop();
    obj.body.enable = false;
    obj.setActive(false).setVisible(false);
  }

  // ---------- Interface ----------
  createHud() {
    const style = (size, color = '#cfe3d4') => ({ fontFamily: FONT, fontSize: `${size}px`, color });
    this.hudGfx = this.add.graphics().setScrollFactor(0).setDepth(1100);
    this.nightText = this.add.text(16, 10, '', style(22)).setScrollFactor(0).setDepth(1100);
    this.infoText = this.add.text(16, 38, '', style(14, '#8aa3b3')).setScrollFactor(0).setDepth(1100);
    this.heroLabel = this.add.text(0, 0, 'Héros', style(12, '#8aa3b3')).setScrollFactor(0).setDepth(1100);
    this.genLabel = this.add.text(0, 0, 'Générateur', style(12, '#8aa3b3')).setScrollFactor(0).setDepth(1100);
    this.bannerTitle = this.add.text(0, 0, '', style(34, '#ffffff')).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setAlpha(0);
    this.bannerSub = this.add.text(0, 0, '', style(16, '#cfe3d4')).setOrigin(0.5).setScrollFactor(0).setDepth(1200).setAlpha(0);
    this.add.text(0, 0, 'V0.2', style(11, '#5d7383')).setScrollFactor(0).setDepth(1100).setName('version');
  }

  updateHud(time) {
    const { width, height } = this.scale;
    const g = this.hudGfx.clear();

    if (this.state === 'over') {
      this.nightText.setText(`Nuit ${this.night}`);
      this.infoText.setText(`☠ ${this.kills}`);
    } else if (this.state === 'night') {
      this.nightText.setText(`Nuit ${this.night}`);
      this.infoText.setText(`Rampeurs restants : ${this.toSpawn + this.rampeurs.countActive(true)}   ☠ ${this.kills}`);
    } else {
      this.nightText.setText(this.night === 0 ? 'Crépuscule' : `Nuits survécues : ${this.nightsSurvived}`);
      const s = Math.max(0, Math.ceil((this.nextNightAt - time) / 1000));
      this.infoText.setText(`Nuit ${this.night + 1} dans ${s} s   ☠ ${this.kills}`);
    }

    // Barres de vie (en haut, au centre)
    const bw = Math.min(200, width * 0.22);
    const x0 = width / 2 - bw - 10;
    const x1 = width / 2 + 10;
    this.drawBar(g, x0, 26, bw, this.hero.hp / H.maxHp, 0x6fd08c);
    this.drawBar(g, x1, 26, bw, this.generator.hp / G.maxHp, time - this.generatorHitAt < 150 ? 0xff6b6b : 0x5fd6ff);
    this.heroLabel.setPosition(x0, 8);
    this.genLabel.setPosition(x1, 8);
    this.children.getByName('version').setPosition(width - 34, 8);

    this.drawGeneratorPointer(g, width, height, time);
    this.bannerTitle.setPosition(width / 2, height * 0.32);
    this.bannerSub.setPosition(width / 2, height * 0.32 + 34);
  }

  drawBar(g, x, y, w, ratio, color) {
    g.fillStyle(0x000000, 0.5).fillRoundedRect(x, y, w, 12, 4);
    g.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(0, w * ratio), 12, 4);
    g.lineStyle(1, 0xffffff, 0.25).strokeRoundedRect(x, y, w, 12, 4);
  }

  // Flèche au bord de l'écran vers le générateur quand il est hors champ
  drawGeneratorPointer(g, width, height, time) {
    const cam = this.cameras.main;
    if (cam.worldView.contains(this.generator.x, this.generator.y)) return;
    const sx = this.generator.x - cam.worldView.x;
    const sy = this.generator.y - cam.worldView.y;
    const cx = width / 2;
    const cy = height / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    const m = 34;
    const k = Math.min((cx - m) / Math.abs(Math.cos(a) || 1e-6), (cy - m) / Math.abs(Math.sin(a) || 1e-6));
    const px = cx + Math.cos(a) * k;
    const py = cy + Math.sin(a) * k;
    const hit = time - this.generatorHitAt < 400;
    g.fillStyle(hit ? 0xff6b6b : 0x5fd6ff, hit ? 0.95 : 0.7);
    g.fillTriangle(
      px + Math.cos(a) * 14, py + Math.sin(a) * 14,
      px + Math.cos(a + 2.4) * 12, py + Math.sin(a + 2.4) * 12,
      px + Math.cos(a - 2.4) * 12, py + Math.sin(a - 2.4) * 12,
    );
  }

  showBanner(title, sub) {
    this.tweens.killTweensOf([this.bannerTitle, this.bannerSub]);
    this.bannerTitle.setText(title).setAlpha(1);
    this.bannerSub.setText(sub).setAlpha(1);
    this.tweens.add({ targets: [this.bannerTitle, this.bannerSub], alpha: 0, delay: 1800, duration: 600 });
  }

  // ---------- Défaite ----------
  gameOver(reason) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.physics.pause();
    this.hero.setAlpha(1);
    this.updateHud(this.time.now);
    [this.moveStick, this.aimStick].forEach((s) => { s.base.setVisible(false); s.knob.setVisible(false); });

    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x000000, 0.65).setOrigin(0).setScrollFactor(0).setDepth(1300);
    const t = (y, txt, size, color) => this.add.text(width / 2, y, txt, { fontFamily: FONT, fontSize: `${size}px`, color })
      .setOrigin(0.5).setScrollFactor(0).setDepth(1301);
    t(height * 0.3, 'Partie perdue', 38, '#ff6b6b');
    t(height * 0.3 + 44, reason, 18, '#cfe3d4');
    t(height * 0.3 + 84, `Nuits survécues : ${this.nightsSurvived}   ·   Rampeurs tués : ${this.kills}`, 18, '#ffffff');
    const again = t(height * 0.3 + 140, 'Touchez l\'écran pour rejouer', 16, '#ffc857').setAlpha(0);

    // Petit délai pour éviter de relancer par un tap involontaire
    this.time.delayedCall(900, () => {
      again.setAlpha(1);
      this.input.once('pointerdown', () => this.scene.restart());
    });
  }
}
