import Phaser from 'phaser';
import BALANCE from '../config/balance.json';
import { VirtualJoystick } from '../input/VirtualJoystick.js';

const { world: W, hero: H, weapon: WP, rampeur: R, spawn: S, controls: C } = BALANCE;

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.physics.world.setBounds(0, 0, W.width, W.height);
    this.add.tileSprite(0, 0, W.width, W.height, 'ground').setOrigin(0);
    // Bordure de la carte
    this.add.rectangle(W.width / 2, W.height / 2, W.width, W.height).setStrokeStyle(6, 0x3a4b57);

    // Héros (départ au centre : future position de la base)
    this.hero = this.physics.add.image(W.width / 2, W.height / 2, 'hero').setDepth(10);
    this.hero.body.setCircle(H.radius, this.hero.width / 2 - H.radius, this.hero.height / 2 - H.radius);
    this.hero.setCollideWorldBounds(true);
    this.aim = new Phaser.Math.Vector2(1, 0);

    // Pools (réutilisation des objets)
    this.bullets = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: WP.poolSize });
    this.rampeurs = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: R.poolSize });
    this.puffs = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 40 });

    this.physics.add.overlap(this.bullets, this.rampeurs, this.onBulletHit, null, this);
    this.physics.add.collider(this.rampeurs, this.rampeurs);
    this.physics.add.collider(this.hero, this.rampeurs);

    // Caméra
    this.cameras.main.setBounds(0, 0, W.width, W.height);
    this.cameras.main.startFollow(this.hero, true, 0.15, 0.15);

    // Contrôles tactiles
    this.moveStick = new VirtualJoystick(this, 'left', C);
    this.aimStick = new VirtualJoystick(this, 'right', C);

    // Repli clavier/souris pour tester sur ordinateur
    this.keys = this.input.keyboard.addKeys('W,A,S,D,Z,Q,UP,DOWN,LEFT,RIGHT');

    // HUD
    this.kills = 0;
    this.elapsed = 0;
    this.hud = this.add.text(16, 12, '', {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#cfe3d4',
    }).setScrollFactor(0).setDepth(1100);
    this.add.text(16, 38, 'V0.1', { fontFamily: 'system-ui', fontSize: '12px', color: '#5d7383' })
      .setScrollFactor(0).setDepth(1100);

    // Apparitions
    this.lastShot = 0;
    this.spawnInterval = S.initialIntervalMs;
    this.nextSpawn = this.time.now + S.initialDelayMs;
  }

  update(time, delta) {
    this.elapsed += delta;
    this.updateHero();
    this.updateShooting(time);
    this.updateBullets(time);
    this.updateRampeurs(time);
    this.updateSpawns(time);

    const s = Math.floor(this.elapsed / 1000);
    this.hud.setText(`☠ ${this.kills}   ⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  }

  // ---------- Héros ----------
  updateHero() {
    const move = new Phaser.Math.Vector2(this.moveStick.value.x, this.moveStick.value.y);
    if (!this.moveStick.active) {
      const k = this.keys;
      move.x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.Q.isDown || k.LEFT.isDown ? 1 : 0);
      move.y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.Z.isDown || k.UP.isDown ? 1 : 0);
      if (move.lengthSq() > 1) move.normalize();
    }
    this.hero.setVelocity(move.x * H.speed, move.y * H.speed);
    if (move.lengthSq() > 0.01 && !this.isAiming()) this.aim.copy(move).normalize();
    this.hero.setRotation(this.aim.angle());
  }

  isAiming() {
    return this.aimStick.force > WP.aimDeadZone || this.input.activePointer.isDown && !this.input.activePointer.wasTouch;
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
      if (b && b.active && time >= b.expireAt) this.release(b);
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
    // Recul + flash
    const a = Phaser.Math.Angle.Between(this.hero.x, this.hero.y, rampeur.x, rampeur.y);
    rampeur.body.setVelocity(Math.cos(a) * R.knockback, Math.sin(a) * R.knockback);
    rampeur.stunUntil = this.time.now + R.knockbackMs;
    rampeur.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(60, () => rampeur.active && rampeur.clearTint());
  }

  // ---------- Rampeurs ----------
  updateSpawns(time) {
    if (time < this.nextSpawn) return;
    this.nextSpawn = time + this.spawnInterval;
    this.spawnInterval = Math.max(S.minIntervalMs, this.spawnInterval - S.intervalDecayMs);

    if (this.rampeurs.countActive(true) >= S.maxAlive) return;
    const cam = this.cameras.main;
    const offscreen = Math.hypot(cam.width, cam.height) / 2 + 60;
    const dist = Math.max(S.minDistanceFromHero, offscreen);
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const cx = Phaser.Math.Clamp(this.hero.x + Math.cos(angle) * dist, R.radius, W.width - R.radius);
    const cy = Phaser.Math.Clamp(this.hero.y + Math.sin(angle) * dist, R.radius, W.height - R.radius);

    const n = Phaser.Math.Between(S.groupSizeMin, S.groupSizeMax);
    for (let i = 0; i < n; i++) {
      this.spawnRampeur(
        Phaser.Math.Clamp(cx + Phaser.Math.FloatBetween(-S.groupSpread, S.groupSpread), R.radius, W.width - R.radius),
        Phaser.Math.Clamp(cy + Phaser.Math.FloatBetween(-S.groupSpread, S.groupSpread), R.radius, W.height - R.radius),
      );
    }
  }

  spawnRampeur(x, y) {
    if (this.rampeurs.countActive(true) >= S.maxAlive) return;
    const r = this.rampeurs.get(x, y, 'rampeur');
    if (!r) return;
    r.setActive(true).setVisible(true).setDepth(8).clearTint().setAlpha(1).setScale(1);
    r.body.enable = true;
    r.body.reset(x, y);
    r.body.setCircle(R.radius, r.width / 2 - R.radius, r.height / 2 - R.radius);
    r.setCollideWorldBounds(true);
    r.hp = R.hp;
    r.speed = R.speed * (1 + Phaser.Math.FloatBetween(-R.speedVariance, R.speedVariance));
    r.stunUntil = 0;
  }

  updateRampeurs(time) {
    this.rampeurs.getChildren().forEach((r) => {
      if (!r || !r.active || time < r.stunUntil) return;
      const a = Phaser.Math.Angle.Between(r.x, r.y, this.hero.x, this.hero.y);
      r.body.setVelocity(Math.cos(a) * r.speed, Math.sin(a) * r.speed);
      r.setRotation(a);
    });
  }

  kill(rampeur) {
    this.kills++;
    const puff = this.puffs.get(rampeur.x, rampeur.y, 'rampeur');
    if (puff) {
      puff.setActive(true).setVisible(true).setDepth(7).setAlpha(1).setScale(1).setTint(0xffc857).setTintMode(Phaser.TintModes.FILL);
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
}
