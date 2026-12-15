import Phaser from 'phaser';
import BALANCE from '../config/balance.json';
import { DPR, TS, circleBody } from '../display.js';
import { buildMap } from '../world/MapBuilder.js';
import { Resources } from '../world/Resources.js';
import { Scrap } from '../world/Scrap.js';
import { Structures } from '../world/Structures.js';

const {
  world: W, hero: H, generator: G, weapon: WP, rampeur: R, nights: N, day: D, scrap: SC, resources: RES,
  build: BU, structures: ST, coureur: CR, bonuses: BN,
} = BALANCE;
// Types de créatures (même pool, mêmes collisions ; valeurs dans balance.json)
const KINDS = {
  rampeur: { cfg: R, texture: 'rampeur', anim: 'rampeur-crawl' },
  coureur: { cfg: CR, texture: 'coureur', anim: 'coureur-run' },
};
const NO_STICK = { value: new Phaser.Math.Vector2(0, 0), force: 0, active: false };

/**
 * Scène du monde : carte, héros, générateur, Rampeurs, cycle jour/nuit, ressources, ferraille,
 * constructions, bonus et défaite.
 * L'interface (joysticks, barres, messages) est dans UIScene, qui lit l'état exposé ici.
 */
export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    this.state = 'day'; // 'day' | 'night' | 'bonus' (choix après une nuit) | 'over'
    this.day = 0;
    this.night = 0;
    this.nightsSurvived = 0;
    this.kills = 0;
    this.toSpawn = 0;
    this.toSpawnCoureurs = 0;
    this.overReason = '';
    // Effets des bonus choisis (valables pour la partie)
    this.mods = {
      doubleShot: false, fireRateMult: 1, pierce: 0, speedMult: 1,
      magnetMult: 1, turretDamageMult: 1, autoRepair: 0, shield: false,
    };
    this.bonusStacks = {};
    this.bonusChoices = null;
    this.shieldReadyAt = 0;

    this.physics.world.setBounds(0, 0, W.width, W.height);
    const base = { x: W.width / 2, y: W.height / 2 };
    buildMap(this, W, base);

    // Générateur : visuel + corps physique circulaire immobile
    this.generatorSprite = this.add.image(base.x, base.y, 'generator').setDepth(5).setScale(1 / TS);
    const glow = this.add.image(base.x, base.y, 'glow').setDepth(21)
      .setBlendMode(Phaser.BlendModes.ADD).setScale(1.4 / TS);
    this.tweens.add({ targets: glow, scale: 1.7 / TS, alpha: 0.7, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.generator = this.add.zone(base.x, base.y, G.radius * 2, G.radius * 2);
    this.physics.add.existing(this.generator, true);
    this.generator.body.setCircle(G.radius);
    this.generator.hp = G.maxHp;
    this.generatorHitAt = -Infinity;

    // Héros, juste à côté du générateur
    this.hero = this.physics.add.sprite(base.x, base.y + G.radius + 60, 'hero', 0).setDepth(10).setScale(1 / TS);
    circleBody(this.hero, H.radius);
    this.hero.setCollideWorldBounds(true);
    this.hero.hp = H.maxHp;
    this.heroInvulnerableUntil = 0;
    this.aim = new Phaser.Math.Vector2(0, -1);
    this.shieldSprite = this.add.image(0, 0, 'shield').setDepth(22).setScale(1 / TS)
      .setBlendMode(Phaser.BlendModes.ADD).setVisible(false);

    // Pools (réutilisation des objets)
    this.bullets = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image, maxSize: WP.poolSize });
    this.rampeurs = this.physics.add.group({ classType: Phaser.Physics.Arcade.Sprite, maxSize: R.poolSize });
    this.splats = this.add.group({ classType: Phaser.GameObjects.Image, maxSize: 40 });
    this.muzzle = this.add.image(0, 0, 'muzzle').setDepth(22).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.muzzleUntil = 0;

    // Obscurité de la nuit (au-dessus du monde, sous les lumières : halo, flashs, balles)
    this.darkness = this.add.rectangle(0, 0, W.width, W.height, 0x0a1030).setOrigin(0).setDepth(20).setAlpha(0);

    // Ferraille et ressources (placées au hasard à chaque partie)
    this.scrap = new Scrap(this, SC);
    this.resources = new Resources(this, RES, W, base);
    this.setCreatureStats(1);
    this.resources.placeInitial();
    this.structures = new Structures(this, ST, BU, base);

    this.physics.add.overlap(this.bullets, this.rampeurs, this.onBulletHit, null, this);
    this.physics.add.collider(this.rampeurs, this.rampeurs);
    this.physics.add.collider(this.hero, this.generator);
    this.physics.add.collider(this.hero, this.resources.group);
    this.physics.add.overlap(this.bullets, this.resources.group, (b, zone) => {
      if (!b.active) return;
      this.release(b);
      this.resources.hit(zone, b.damage);
    });
    this.physics.add.collider(this.hero, this.rampeurs, (hero, r) => this.bite(r, 'hero'));
    this.physics.add.collider(this.generator, this.rampeurs, (gen, r) => this.bite(r, 'generator'));
    this.physics.add.collider(this.hero, this.structures.group);
    this.physics.add.collider(this.rampeurs, this.structures.group, (r, zone) => this.bite(r, 'structure', zone));

    // Caméra zoomée de la densité d'écran : 1 px du monde = 1 px CSS
    this.cameras.main.setZoom(DPR);
    this.cameras.main.setBounds(0, 0, W.width, W.height);
    this.cameras.main.startFollow(this.hero, true, 0.15, 0.15);

    // Repli clavier/souris pour tester sur ordinateur
    this.keys = this.input.keyboard.addKeys('W,A,S,D,Z,Q,UP,DOWN,LEFT,RIGHT');
    this.lastShot = 0;

    this.startDay(this.time.now);
  }

  get ui() { return this.scene.get('UI'); }
  get moveStick() { return this.ui?.moveStick ?? NO_STICK; }
  get aimStick() { return this.ui?.aimStick ?? NO_STICK; }

  // Message central affiché par l'interface
  setBanner(title, sub) {
    this.banner = { title, sub };
  }

  update(time, delta) {
    if (this.state === 'over' || this.state === 'bonus') return;
    this.updateHero(time);
    this.scrap.update(time, delta, this.hero, this.mods.magnetMult);
    this.updateShooting(time);
    this.updateBullets(time);
    this.updateRampeurs(time);
    this.structures.update(time, delta);
    this.updateNight(time);
  }

  // ---------- Construction (appelé par l'interface) ----------
  toggleBuild() { this.structures.setMode(!this.structures.mode); }
  selectBuild(type) { this.structures.select(type); }
  confirmBuild() { return this.structures.confirm(); }
  repairNearby() { return this.structures.repair(); }

  // ---------- Jour / nuit ----------
  // Vie et vitesse des créatures pour la nuit n (les gardiens du jour n ont celles de la nuit n)
  setCreatureStats(n) {
    this.hpMult = 1 + N.hpBonusPerNight * (n - 1);
    this.speedMultCreatures = 1 + N.speedBonusPerNight * (n - 1);
  }

  startDay(time) {
    this.day++;
    this.state = 'day';
    this.dayEndsAt = time + D.durationMs;
    this.duskWarned = false;
    this.setCreatureStats(this.day);
    if (this.day > 1) this.resources.placeNewDay();
    this.fadeDarkness(0, 2500);
    this.setBanner(`Jour ${this.day}`, 'Récolte la ferraille avant la nuit');
  }

  fadeDarkness(alpha, duration) {
    this.tweens.killTweensOf(this.darkness);
    this.tweens.add({ targets: this.darkness, alpha, duration });
  }

  updateDay(time) {
    if (!this.duskWarned && this.dayEndsAt - time <= D.warningMs) {
      this.duskWarned = true;
      this.fadeDarkness(D.duskDarkness, 3000);
      this.setBanner('La nuit tombe !', 'Retourne défendre le générateur');
    }
    if (time >= this.dayEndsAt) this.startNight(time);
  }

  startNight(time) {
    this.night++;
    this.state = 'night';
    const n = this.night - 1;
    this.toSpawn = N.rampeursFirstNight + N.rampeursPerNight * n;
    this.toSpawnCoureurs = this.night >= CR.firstNight
      ? CR.countFirstNight + CR.countPerNight * (this.night - CR.firstNight) : 0;
    this.spawnInterval = Math.max(N.spawnIntervalMinMs, N.spawnIntervalFirstNightMs - N.spawnIntervalDecayPerNightMs * n);
    this.setCreatureStats(this.night);
    this.nextSpawn = time;
    // Les gardiens des épaves se joignent à l'attaque
    this.rampeurs.getChildren().forEach((r) => { if (r.active) r.guard = null; });
    this.fadeDarkness(N.darkness, 2000);
    this.setBanner(`Nuit ${this.night}`, this.toSpawnCoureurs
      ? `${this.toSpawn} Rampeurs et ${this.toSpawnCoureurs} Coureurs approchent`
      : `${this.toSpawn} Rampeurs approchent`);
  }

  updateNight(time) {
    if (this.state === 'day') {
      this.updateDay(time);
      return;
    }
    if (this.toSpawn + this.toSpawnCoureurs > 0 && time >= this.nextSpawn) {
      this.nextSpawn = time + this.spawnInterval;
      this.spawnGroup();
    }
    if (this.toSpawn + this.toSpawnCoureurs === 0 && this.rampeurs.countActive(true) === 0) {
      this.nightsSurvived = this.night;
      this.offerBonus();
    }
  }

  // ---------- Bonus (1 parmi 3 après chaque nuit) ----------
  offerBonus() {
    const available = Object.keys(BN.list).filter((k) => (this.bonusStacks[k] || 0) < BN.list[k].maxStacks);
    if (!available.length) {
      this.startDay(this.time.now);
      return;
    }
    this.state = 'bonus';
    this.structures.setMode(false);
    this.physics.pause();
    this.hero.anims.stop();
    this.bonusChoices = Phaser.Utils.Array.Shuffle(available).slice(0, BN.choices);
    this.setBanner(`Nuit ${this.night} survécue`, '');
  }

  chooseBonus(key) {
    if (this.state !== 'bonus' || !this.bonusChoices?.includes(key)) return;
    this.applyBonus(key);
    this.bonusStacks[key] = (this.bonusStacks[key] || 0) + 1;
    this.bonusChoices = null;
    this.physics.resume();
    this.startDay(this.time.now);
    this.setBanner(`${BN.list[key].icon} ${BN.list[key].name}`, `Jour ${this.day} : récolte la ferraille`);
  }

  applyBonus(key) {
    const b = BN.list[key];
    const m = this.mods;
    switch (key) {
      case 'tirDouble': m.doubleShot = true; break;
      case 'cadence': m.fireRateMult /= 1 + b.value; break;
      case 'percantes': m.pierce += b.value; break;
      case 'vitesse': m.speedMult += b.value; break;
      case 'aimant': m.magnetMult += b.value; break;
      case 'tourelles': m.turretDamageMult += b.value; break;
      case 'autoReparation': m.autoRepair += b.value; break;
      case 'bouclier': m.shield = true; this.shieldReadyAt = this.time.now; break;
      default: break;
    }
  }

  spawnGroup() {
    if (this.rampeurs.countActive(true) >= N.maxAlive) return;
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const point = (a) => ({
      x: Phaser.Math.Clamp(this.generator.x + Math.cos(a) * N.spawnDistanceFromGenerator, R.radius, W.width - R.radius),
      y: Phaser.Math.Clamp(this.generator.y + Math.sin(a) * N.spawnDistanceFromGenerator, R.radius, W.height - R.radius),
    });
    let c = point(angle);
    // Évite de faire apparaître un groupe sous les yeux du héros
    if (this.cameras.main.worldView.contains(c.x, c.y)) c = point(angle + Math.PI);

    // Type du groupe tiré au hasard, proportionnellement à ce qu'il reste à envoyer
    const coureur = Math.random() * (this.toSpawn + this.toSpawnCoureurs) < this.toSpawnCoureurs;
    const kind = coureur ? 'coureur' : 'rampeur';
    const left = coureur ? this.toSpawnCoureurs : this.toSpawn;
    const n = Math.min(left, coureur
      ? Phaser.Math.Between(CR.groupSizeMin, CR.groupSizeMax)
      : Phaser.Math.Between(N.groupSizeMin, N.groupSizeMax));
    for (let i = 0; i < n; i++) {
      const ok = this.spawnRampeur(
        Phaser.Math.Clamp(c.x + Phaser.Math.FloatBetween(-N.groupSpread, N.groupSpread), R.radius, W.width - R.radius),
        Phaser.Math.Clamp(c.y + Phaser.Math.FloatBetween(-N.groupSpread, N.groupSpread), R.radius, W.height - R.radius),
        kind,
      );
      if (!ok) continue;
      if (coureur) this.toSpawnCoureurs--; else this.toSpawn--;
    }
  }

  // Crée une créature (Rampeur par défaut) en réutilisant le pool
  spawnRampeur(x, y, kind = 'rampeur') {
    const K = KINDS[kind];
    const c = K.cfg;
    const r = this.rampeurs.get(x, y, K.texture, 0);
    if (!r) return false;
    r.kind = kind;
    r.cfg = c;
    r.setTexture(K.texture, 0);
    r.setActive(true).setVisible(true).setDepth(8).clearTint().setAlpha(1).setScale(1 / TS);
    r.body.enable = true;
    r.body.reset(x, y);
    circleBody(r, c.radius);
    r.setCollideWorldBounds(true);
    r.anims.play({ key: K.anim, startFrame: Phaser.Math.Between(0, 1) });
    r.anims.timeScale = 1;
    r.hp = c.hp * this.hpMult;
    r.speed = c.speed * this.speedMultCreatures * (1 + Phaser.Math.FloatBetween(-c.speedVariance, c.speedVariance));
    r.stunUntil = 0;
    r.nextBite = 0;
    r.guard = null;
    return r;
  }

  // Rampeurs endormis autour d'une grosse épave : ils se réveillent si le héros approche
  spawnGuards(x, y, count, radius) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.3, 0.3);
      const d = radius + R.radius + Phaser.Math.Between(20, 60);
      const gx = x + Math.cos(a) * d;
      const gy = y + Math.sin(a) * d;
      const r = this.spawnRampeur(gx, gy);
      if (!r) return;
      r.guard = { x: gx, y: gy, awake: false };
      r.setRotation(a + Math.PI);
      r.anims.timeScale = 0.3;
    }
  }

  // ---------- Héros ----------
  updateHero(time) {
    const stick = this.moveStick;
    const move = new Phaser.Math.Vector2(stick.value.x, stick.value.y);
    if (!stick.active) {
      const k = this.keys;
      move.x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.Q.isDown || k.LEFT.isDown ? 1 : 0);
      move.y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.Z.isDown || k.UP.isDown ? 1 : 0);
      if (move.lengthSq() > 1) move.normalize();
    }
    const speed = H.speed * this.mods.speedMult;
    this.hero.setVelocity(move.x * speed, move.y * speed);
    // Bouclier prêt : anneau autour du héros
    this.shieldSprite.setVisible(this.mods.shield && time >= this.shieldReadyAt).setPosition(this.hero.x, this.hero.y);
    if (move.lengthSq() > 0.01) {
      this.hero.anims.play('hero-walk', true);
      this.hero.anims.timeScale = Math.max(0.5, move.length());
    } else if (this.hero.anims.isPlaying) {
      this.hero.anims.stop();
      this.hero.setFrame(0);
    }
    if (move.lengthSq() > 0.01 && !this.isAiming()) this.aim.copy(move).normalize();
    if (time >= this.muzzleUntil) this.muzzle.setVisible(false);
    // Clignote pendant l'invulnérabilité
    this.hero.setAlpha(time < this.heroInvulnerableUntil && Math.floor(time / 80) % 2 ? 0.35 : 1);
  }

  isAiming() {
    const p = this.input.activePointer;
    return this.aimStick.force > WP.aimDeadZone || (p.isDown && !p.wasTouch);
  }

  bite(rampeur, target, zone) {
    const time = this.time.now;
    if (this.state === 'over' || time < rampeur.nextBite) return;
    const c = rampeur.cfg;
    rampeur.nextBite = time + c.biteCooldownMs;

    if (target === 'hero') {
      if (time < this.heroInvulnerableUntil) return;
      if (this.mods.shield && time >= this.shieldReadyAt) {
        // Le bouclier encaisse le coup
        this.shieldReadyAt = time + BN.list.bouclier.cooldownMs;
        this.heroInvulnerableUntil = time + H.invulnerableMs;
        this.cameras.main.flash(120, 110, 220, 255, false);
        return;
      }
      this.hero.hp = Math.max(0, this.hero.hp - c.damageToHero);
      this.heroInvulnerableUntil = time + H.invulnerableMs;
      this.cameras.main.shake(90, 0.006);
      this.cameras.main.flash(120, 120, 0, 0, false);
      if (this.hero.hp <= 0) this.gameOver('Le héros est mort');
    } else if (target === 'structure') {
      this.structures.damage(zone, c.damageToStructure);
    } else {
      this.generator.hp = Math.max(0, this.generator.hp - c.damageToGenerator);
      this.generatorHitAt = time;
      this.generatorSprite.setTint(0xff6b6b);
      this.time.delayedCall(80, () => this.generatorSprite.clearTint());
      if (this.generator.hp <= 0) this.gameOver('Le générateur est détruit');
    }
  }

  // ---------- Tir ----------
  updateShooting(time) {
    const p = this.input.activePointer;
    const stick = this.aimStick;
    let firing = false;
    if (stick.force > WP.aimDeadZone) {
      this.aim.copy(stick.value).normalize();
      firing = true;
    } else if (p.isDown && !p.wasTouch) {
      const wp = p.positionToCamera(this.cameras.main);
      this.aim.set(wp.x - this.hero.x, wp.y - this.hero.y).normalize();
      firing = true;
    }
    this.hero.setRotation(this.aim.angle());
    if (firing && time - this.lastShot >= WP.fireRateMs * this.mods.fireRateMult) {
      this.lastShot = time;
      this.fire(time);
    }
  }

  fire(time) {
    const angle = this.aim.angle() + Phaser.Math.DegToRad(Phaser.Math.FloatBetween(-WP.spreadDeg, WP.spreadDeg));
    // Le canon est décalé sur la droite du soldat
    const side = 7;
    const ox = this.hero.x + Math.cos(angle + Math.PI / 2) * side;
    const oy = this.hero.y + Math.sin(angle + Math.PI / 2) * side;
    const muzzle = 57; // bout du canon, en px du monde depuis le centre du soldat
    const x = ox + Math.cos(angle) * muzzle;
    const y = oy + Math.sin(angle) * muzzle;
    if (this.mods.doubleShot) {
      // Deux balles parallèles
      const px = Math.cos(angle + Math.PI / 2) * 5;
      const py = Math.sin(angle + Math.PI / 2) * 5;
      [-1, 1].forEach((k) => {
        const b = this.spawnBullet(x + px * k, y + py * k, angle, WP.bulletDamage, WP.bulletSpeed, WP.bulletLifetimeMs);
        if (b) b.pierce = this.mods.pierce;
      });
    } else {
      const b = this.spawnBullet(x, y, angle, WP.bulletDamage, WP.bulletSpeed, WP.bulletLifetimeMs);
      if (b) b.pierce = this.mods.pierce;
    }
    this.muzzle.setPosition(x, y).setRotation(angle).setScale(Phaser.Math.FloatBetween(0.8, 1.2) / TS).setVisible(true);
    this.muzzleUntil = time + 50;
  }

  // Balle tirée par le héros ou par une tourelle (pool partagé)
  spawnBullet(x, y, angle, damage, speed, lifetimeMs) {
    const b = this.bullets.get(x, y, 'bullet');
    if (!b) return null; // pool épuisé
    b.setActive(true).setVisible(true).setDepth(21).setRotation(angle).setScale(1 / TS);
    b.body.enable = true;
    b.body.reset(x, y);
    circleBody(b, WP.bulletRadius);
    b.body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    b.damage = damage;
    b.pierce = 0; // ennemis supplémentaires traversés (bonus Balles perçantes)
    b.hits = b.hits || new Set();
    b.hits.clear();
    b.expireAt = this.time.now + lifetimeMs;
    return b;
  }

  updateBullets(time) {
    this.bullets.getChildren().forEach((b) => {
      if (b.active && time >= b.expireAt) this.release(b);
    });
  }

  onBulletHit(bullet, rampeur) {
    if (!bullet.active || !rampeur.active || bullet.hits.has(rampeur)) return;
    const dir = Math.atan2(bullet.body.velocity.y, bullet.body.velocity.x);
    bullet.hits.add(rampeur);
    if (bullet.pierce > 0) bullet.pierce--;
    else this.release(bullet);
    rampeur.hp -= bullet.damage;
    if (rampeur.hp <= 0) {
      this.kill(rampeur);
      return;
    }
    rampeur.body.setVelocity(Math.cos(dir) * rampeur.cfg.knockback, Math.sin(dir) * rampeur.cfg.knockback);
    rampeur.stunUntil = this.time.now + rampeur.cfg.knockbackMs;
    if (rampeur.guard && !rampeur.guard.awake) {
      rampeur.guard.awake = true; // un gardien touché se réveille
      rampeur.anims.timeScale = 1;
    }
    rampeur.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(60, () => rampeur.active && rampeur.clearTint());
  }

  // ---------- Rampeurs ----------
  updateRampeurs(time) {
    const aggro2 = R.heroAggroRadius * R.heroAggroRadius;
    this.rampeurs.getChildren().forEach((r) => {
      if (!r.active || time < r.stunUntil) return;
      if (r.guard) {
        this.updateGuard(r);
        return;
      }
      // Rampeur : le générateur, sauf si le héros passe tout près. Coureur : toujours le héros.
      const nearHero = Phaser.Math.Distance.Squared(r.x, r.y, this.hero.x, this.hero.y) < aggro2;
      const target = r.kind === 'coureur' || nearHero ? this.hero : this.generator;
      const a = Phaser.Math.Angle.Between(r.x, r.y, target.x, target.y);
      r.body.setVelocity(Math.cos(a) * r.speed, Math.sin(a) * r.speed);
      r.setRotation(a);
    });
  }

  updateGuard(r) {
    const g = r.guard;
    const heroFromPost = Phaser.Math.Distance.Between(g.x, g.y, this.hero.x, this.hero.y);
    const heroDist = Phaser.Math.Distance.Between(r.x, r.y, this.hero.x, this.hero.y);
    if (!g.awake && heroDist < RES.guardAggroRadius) {
      g.awake = true;
      r.anims.timeScale = 1;
    }
    if (!g.awake) {
      r.body.setVelocity(0, 0);
      return;
    }
    let tx = this.hero.x;
    let ty = this.hero.y;
    if (heroFromPost > RES.guardLeashRadius) {
      // Le héros s'est enfui : retour au poste, puis rendormissement
      tx = g.x;
      ty = g.y;
      if (Phaser.Math.Distance.Between(r.x, r.y, g.x, g.y) < 12) {
        g.awake = false;
        r.anims.timeScale = 0.3;
        r.body.setVelocity(0, 0);
        return;
      }
    }
    const a = Phaser.Math.Angle.Between(r.x, r.y, tx, ty);
    r.body.setVelocity(Math.cos(a) * r.speed, Math.sin(a) * r.speed);
    r.setRotation(a);
  }

  kill(rampeur) {
    this.kills++;
    const dropChance = rampeur.cfg.scrapDropChance ?? SC.rampeurDropChance;
    if (Math.random() < dropChance) this.scrap.drop(rampeur.x, rampeur.y, SC.rampeurDropAmount);
    const splat = this.splats.get(rampeur.x, rampeur.y, 'splat');
    if (splat) {
      splat.setActive(true).setVisible(true).setDepth(6).setAlpha(1).setScale(0.6 / TS)
        .setRotation(Phaser.Math.FloatBetween(0, Math.PI * 2));
      this.tweens.add({ targets: splat, scale: 1.3 / TS, duration: 120, ease: 'Quad.easeOut' });
      this.tweens.add({
        targets: splat, alpha: 0, delay: 600, duration: 1400,
        onComplete: () => this.splats.killAndHide(splat),
      });
    }
    this.cameras.main.shake(40, 0.002);
    this.release(rampeur);
  }

  release(obj) {
    if (obj.anims) obj.anims.stop();
    obj.body.stop();
    obj.body.enable = false;
    obj.setActive(false).setVisible(false);
  }

  // ---------- Défaite ----------
  gameOver(reason) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.overReason = reason;
    this.structures.setMode(false);
    this.physics.pause();
    this.hero.setAlpha(1);
    this.hero.anims.stop();
  }

  // Relance une partie complète (monde + interface)
  restartGame() {
    this.scene.restart();
    this.ui.scene.restart();
  }
}
