import Phaser from 'phaser';
import { TS } from '../display.js';

/**
 * Construit le décor de la carte. La carte est toujours la même (graine fixe),
 * comme prévu dans DESIGN.md : on apprend le terrain d'une partie à l'autre.
 * Tout le décor est plat et franchissable (aucune collision).
 */
export function buildMap(scene, world, base) {
  const rnd = new Phaser.Math.RandomDataGenerator(['colonie-0-carte']);
  const { width: MW, height: MH } = world;
  const add = (x, y, key, frame, depth, opts = {}) => {
    const img = scene.add.image(x, y, key, frame).setDepth(depth);
    img.setScale((opts.scale ?? 1) / TS);
    if (opts.alpha !== undefined) img.setAlpha(opts.alpha);
    img.setRotation(opts.rotation ?? rnd.rotation());
    return img;
  };
  const farFromBase = (x, y, d) => Phaser.Math.Distance.Between(x, y, base.x, base.y) > d;
  const randomPoint = (minDistFromBase = 0) => {
    for (let i = 0; i < 50; i++) {
      const x = rnd.between(80, MW - 80);
      const y = rnd.between(80, MH - 80);
      if (farFromBase(x, y, minDistFromBase)) return { x, y };
    }
    return { x: rnd.between(80, MW - 80), y: rnd.between(80, MH - 80) };
  };

  // Sol
  scene.add.tileSprite(0, 0, MW, MH, 'ground').setOrigin(0).setDepth(0).setTileScale(1 / TS);

  // Grandes variations de teinte pour casser la répétition de la tuile
  for (let i = 0; i < 40; i++) {
    const p = randomPoint();
    add(p.x, p.y, rnd.frac() < 0.55 ? 'patch' : 'sandpatch', undefined, 1, { scale: rnd.realInRange(3, 5) });
  }

  // Lit de rivière asséchée qui traverse la carte d'ouest en est, au sud de la base
  const riverY = (x) => base.y + 520 + Math.sin(x / 380) * 170 + Math.sin(x / 150) * 40;
  for (let x = -40; x < MW + 40; x += 40) {
    const y = riverY(x);
    add(x, y, 'riverbed', undefined, 1, { scale: rnd.realInRange(1.3, 1.8) });
    if (rnd.frac() < 0.6) add(x + rnd.between(-60, 60), y + rnd.between(-55, 55), 'pebble', rnd.between(0, 2), 2);
    if (rnd.frac() < 0.35) add(x + rnd.between(-90, 90), y + rnd.between(-80, 80), 'plant', 0, 2, { scale: rnd.realInRange(0.8, 1.3) });
  }

  // Zone d'impact au nord-est : champ de cratères
  for (let i = 0; i < 12; i++) {
    add(base.x + 750 + rnd.between(-350, 350), base.y - 750 + rnd.between(-300, 300), 'crater', undefined, 1,
      { scale: rnd.realInRange(0.6, 2.4) });
  }
  // Cratères isolés
  for (let i = 0; i < 16; i++) {
    const p = randomPoint(420);
    add(p.x, p.y, 'crater', undefined, 1, { scale: rnd.realInRange(0.5, 1.6) });
  }

  // Champ de plantes violettes au nord-ouest, plantes turquoise au sud-est
  for (let i = 0; i < 70; i++) {
    add(base.x - 800 + rnd.between(-380, 380), base.y - 700 + rnd.between(-320, 320), 'plant', 1, 2,
      { scale: rnd.realInRange(0.7, 1.5) });
  }
  for (let i = 0; i < 45; i++) {
    add(base.x + 850 + rnd.between(-300, 300), base.y + 900 + rnd.between(-260, 260), 'plant', 2, 2,
      { scale: rnd.realInRange(0.7, 1.4) });
  }
  // Végétation éparse, fissures et cailloux
  for (let i = 0; i < 60; i++) {
    const p = randomPoint(300);
    add(p.x, p.y, 'plant', rnd.between(0, 2), 2, { scale: rnd.realInRange(0.6, 1.1) });
  }
  for (let i = 0; i < 55; i++) {
    const p = randomPoint(250);
    add(p.x, p.y, 'crack', undefined, 1, { scale: rnd.realInRange(0.8, 2) });
  }
  for (let i = 0; i < 260; i++) {
    const p = randomPoint(200);
    add(p.x, p.y, 'pebble', rnd.between(0, 2), 2, { scale: rnd.realInRange(0.7, 1.4) });
  }

  // Site du crash : sillon de brûlure venant du nord-est jusqu'à la base
  const trench = Phaser.Math.DegToRad(-40);
  for (let d = 120; d < 950; d += 34) {
    const x = base.x + Math.cos(trench) * d + rnd.between(-12, 12);
    const y = base.y + Math.sin(trench) * d + rnd.between(-12, 12);
    add(x, y, 'scorch', undefined, 1, { scale: rnd.realInRange(0.9, 1.3) * (1 - d / 2200) });
    if (rnd.frac() < 0.5) {
      add(x + rnd.between(-90, 90), y + rnd.between(-90, 90), 'debris', rnd.between(0, 2), 2,
        { scale: rnd.realInRange(0.6, 1.2) });
    }
  }
  add(base.x, base.y, 'scorch', undefined, 1, { scale: 4.2, alpha: 0.85 });

  // Plateforme de plaques métalliques autour du générateur
  const plate = 64;
  for (let gx = -3; gx <= 3; gx++) {
    for (let gy = -3; gy <= 3; gy++) {
      const dist = Math.hypot(gx, gy);
      if (dist > 3.3 || (dist > 2.4 && rnd.frac() < 0.45)) continue; // bords irréguliers
      const p = add(base.x + gx * plate, base.y + gy * plate, 'deck', undefined, 3, {
        rotation: rnd.frac() < 0.15 ? rnd.realInRange(-0.12, 0.12) : 0,
      });
      p.setTint(rnd.frac() < 0.3 ? 0xb8b0a8 : 0xffffff);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = rnd.rotation();
    const d = rnd.between(240, 380);
    add(base.x + Math.cos(a) * d, base.y + Math.sin(a) * d, 'debris', rnd.between(0, 2), 3,
      { scale: rnd.realInRange(0.7, 1.3) });
  }

  // Falaises tout autour de la carte (à cheval sur la bordure)
  const cliff = (x, y) => add(x, y, 'cliff', rnd.between(0, 2), 4, { scale: rnd.realInRange(1.1, 1.7) });
  for (let x = 0; x <= MW; x += 70) {
    cliff(x, -rnd.between(5, 30));
    cliff(x, MH + rnd.between(5, 30));
  }
  for (let y = 0; y <= MH; y += 70) {
    cliff(-rnd.between(5, 30), y);
    cliff(MW + rnd.between(5, 30), y);
  }
}
