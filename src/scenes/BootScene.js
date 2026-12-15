import Phaser from 'phaser';
import BALANCE from '../config/balance.json';
import { TS } from '../display.js';

/**
 * Génère toutes les textures du jeu avec l'API Canvas 2D (aucun fichier image à charger).
 * Convention : les personnages sont dessinés tournés vers la droite (angle 0).
 * Pour passer plus tard à de vrais sprites, il suffit de charger des images sous les mêmes clés.
 */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    this.makeSoldier();
    this.makeRampeur();
    this.makeCoureur();
    this.makeGenerator();
    this.makeProjectiles();
    this.makeGround();
    this.makeDecor();
    this.makeResources();
    this.makeStructures();
    this.makeVignette();

    this.anims.create({
      key: 'hero-walk',
      frames: this.anims.generateFrameNumbers('hero', { frames: [1, 0, 2, 0] }),
      frameRate: 10,
      repeat: -1,
    });
    this.anims.create({
      key: 'coureur-run',
      frames: this.anims.generateFrameNumbers('coureur', { frames: [0, 1] }),
      frameRate: 14,
      repeat: -1,
    });
    this.anims.create({
      key: 'rampeur-crawl',
      frames: this.anims.generateFrameNumbers('rampeur', { frames: [0, 1] }),
      frameRate: 6,
      repeat: -1,
    });

    this.scene.start('Game');
    this.scene.launch('UI');
  }

  // ---------- Outils ----------
  // Les dessins sont faits en « px du monde » ; le canvas est TS fois plus grand.
  canvas(key, w, h, draw) {
    const tex = this.textures.createCanvas(key, w * TS, h * TS);
    const ctx = tex.getContext();
    ctx.scale(TS, TS);
    draw(ctx, w, h);
    tex.refresh();
    return tex;
  }

  // Feuille de sprites : `count` images de taille fw × fh côte à côte
  sheet(key, fw, fh, count, drawFrame) {
    const tex = this.textures.createCanvas(key, fw * count * TS, fh * TS);
    const ctx = tex.getContext();
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.scale(TS, TS);
      ctx.translate(i * fw, 0);
      drawFrame(ctx, i, fw, fh);
      ctx.restore();
      tex.add(i, 0, i * fw * TS, 0, fw * TS, fh * TS);
    }
    tex.refresh();
  }

  static ellipse(ctx, x, y, rx, ry, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  static roundRect(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  // ---------- Soldat (vu de dessus, tourné vers la droite) ----------
  makeSoldier() {
    const E = BootScene.ellipse;
    const RR = BootScene.roundRect;
    const OUT = '#1b1f14';
    // 0 : immobile, 1 : pied gauche devant, 2 : pied droit devant
    // Dessiné sur une base de 72 px, agrandi ×1,3 dans une image de 112 px (place pour le fusil)
    this.sheet('hero', 112, 112, 3, (ctx, frame) => {
      ctx.translate(56, 56);
      ctx.scale(1.3, 1.3);
      ctx.translate(-36, -36);
      const cx = 34;
      const cy = 36;
      // Ombre portée
      E(ctx, cx + 3, cy + 4, 20, 17, 'rgba(0,0,0,0.35)');
      // Bottes
      const step = frame === 1 ? 7 : frame === 2 ? -7 : 0;
      E(ctx, cx + step, cy - 8, 7, 4.5, '#2b2418', OUT, 1.5);
      E(ctx, cx - step, cy + 8, 7, 4.5, '#2b2418', OUT, 1.5);
      // Sac à dos
      RR(ctx, cx - 19, cy - 10, 12, 20, 4, '#4a5230', OUT, 2);
      RR(ctx, cx - 17, cy - 7, 4, 14, 2, '#3a4126');
      // Torse / épaules
      E(ctx, cx - 1, cy, 11, 16, '#5f6e3a', OUT, 2);
      E(ctx, cx + 1, cy - 2, 7, 11, '#6d7d43');
      // Bras (manches) : du haut des épaules jusqu'aux mains sur le fusil
      const arm = (x0, y0, x1, y1) => {
        ctx.lineCap = 'round';
        ctx.strokeStyle = OUT; ctx.lineWidth = 7.5;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.strokeStyle = '#5f6e3a'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      };
      arm(cx + 1, cy + 12, cx + 12, cy + 7);
      arm(cx + 1, cy - 11, cx + 24, cy + 5);
      // Fusil (tenu à droite du corps, canon vers l'avant)
      RR(ctx, cx - 3, cy + 3, 44, 5, 1.5, '#2a2e33', OUT, 1.5);
      RR(ctx, cx + 6, cy + 2, 12, 7, 2, '#3f444b');
      RR(ctx, cx + 13, cy + 7, 4, 6, 1, '#1d2024', OUT, 1);
      RR(ctx, cx + 38, cy + 4, 8, 3, 1, '#111316');
      // Mains
      E(ctx, cx + 12, cy + 7, 3.4, 3.2, '#c99a6b', OUT, 1.2);
      E(ctx, cx + 25, cy + 5.5, 3.4, 3.2, '#c99a6b', OUT, 1.2);
      // Casque
      E(ctx, cx, cy, 10, 10, '#6f7f45', OUT, 2);
      E(ctx, cx + 2, cy - 2, 6, 5.5, '#84955a');
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, Math.PI * 0.6, Math.PI * 1.4);
      ctx.stroke();
      // Visière / lunettes vers l'avant
      RR(ctx, cx + 7, cy - 5, 4, 10, 2, '#7fd6e6', OUT, 1.2);
    });
  }

  // ---------- Rampeur : larve extraterrestre à pattes ----------
  makeRampeur() {
    const E = BootScene.ellipse;
    const OUT = '#26101d';
    this.sheet('rampeur', 56, 56, 2, (ctx, frame) => {
      const cx = 28;
      const cy = 28;
      E(ctx, cx + 2, cy + 4, 20, 13, 'rgba(0,0,0,0.35)');
      // Pattes (alternent d'une image à l'autre)
      ctx.strokeStyle = '#3d1a2e';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      [-10, -2, 6].forEach((x, i) => {
        const swing = ((i + frame) % 2 ? 4 : -4);
        ctx.beginPath();
        ctx.moveTo(cx + x, cy - 6); ctx.lineTo(cx + x + swing, cy - 16);
        ctx.moveTo(cx + x, cy + 6); ctx.lineTo(cx + x - swing, cy + 16);
        ctx.stroke();
      });
      // Segments du corps (arrière → avant)
      const wob = frame ? 1 : -1;
      E(ctx, cx - 14, cy + wob, 7, 6, '#7a2f5b', OUT, 2);
      E(ctx, cx - 6, cy - wob, 9, 9, '#8f3a6b', OUT, 2);
      E(ctx, cx + 4, cy + wob * 0.5, 10, 10, '#a0457a', OUT, 2);
      // Taches dorsales
      E(ctx, cx - 6, cy - wob, 3, 3, '#c9739f');
      E(ctx, cx + 3, cy, 3.5, 3.5, '#c9739f');
      // Tête et mandibules
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + 18, cy - 5); ctx.quadraticCurveTo(cx + 25, cy - 4, cx + 24, cy + (frame ? -1 : 1));
      ctx.moveTo(cx + 18, cy + 5); ctx.quadraticCurveTo(cx + 25, cy + 4, cx + 24, cy + (frame ? 1 : -1));
      ctx.stroke();
      E(ctx, cx + 14, cy, 7, 8, '#5c2245', OUT, 2);
      // Yeux luisants
      E(ctx, cx + 17, cy - 3.5, 2.2, 2.2, '#ffe14d');
      E(ctx, cx + 17, cy + 3.5, 2.2, 2.2, '#ffe14d');
    });

    // Éclaboussure à la mort
    this.canvas('splat', 48, 48, (ctx) => {
      const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
      g.addColorStop(0, 'rgba(230,255,140,1)');
      g.addColorStop(0.5, 'rgba(160,210,70,0.9)');
      g.addColorStop(1, 'rgba(120,170,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        const r = i % 2 ? 12 : 22;
        ctx.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
    });
  }

  // ---------- Coureur : bête fine et rapide, longues pattes ----------
  makeCoureur() {
    const E = BootScene.ellipse;
    const OUT = '#2a1406';
    this.sheet('coureur', 52, 52, 2, (ctx, frame) => {
      const cx = 24;
      const cy = 26;
      E(ctx, cx + 2, cy + 3, 17, 9, 'rgba(0,0,0,0.35)');
      // Longues pattes (foulée alternée)
      ctx.strokeStyle = '#4a2410'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      const s = frame ? 1 : -1;
      [[-6, 1], [4, -1]].forEach(([x, k]) => {
        ctx.beginPath();
        ctx.moveTo(cx + x, cy - 4); ctx.lineTo(cx + x + 6 * s * k, cy - 11); ctx.lineTo(cx + x + 10 * s * k, cy - 17);
        ctx.moveTo(cx + x, cy + 4); ctx.lineTo(cx + x - 6 * s * k, cy + 11); ctx.lineTo(cx + x - 10 * s * k, cy + 17);
        ctx.stroke();
      });
      // Queue
      ctx.strokeStyle = OUT; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.quadraticCurveTo(cx - 18, cy + 5 * s, cx - 23, cy + 2 * s); ctx.stroke();
      ctx.strokeStyle = '#d0622a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.quadraticCurveTo(cx - 18, cy + 5 * s, cx - 23, cy + 2 * s); ctx.stroke();
      // Corps effilé
      E(ctx, cx - 2, cy, 11, 6.5, '#d0622a', OUT, 2);
      E(ctx, cx - 1, cy - 1.5, 7, 2.5, '#f08a45');
      // Tête allongée
      E(ctx, cx + 11, cy, 7, 5, '#b84f1d', OUT, 2);
      ctx.strokeStyle = OUT; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx + 16, cy - 3); ctx.lineTo(cx + 21, cy - 2); ctx.moveTo(cx + 16, cy + 3); ctx.lineTo(cx + 21, cy + 2); ctx.stroke();
      // Yeux verts
      E(ctx, cx + 13, cy - 2.5, 1.7, 1.7, '#9dff5c');
      E(ctx, cx + 13, cy + 2.5, 1.7, 1.7, '#9dff5c');
    });

    // Anneau du bouclier (bonus)
    this.canvas('shield', 80, 80, (ctx) => {
      const g = ctx.createRadialGradient(40, 40, 24, 40, 40, 38);
      g.addColorStop(0, 'rgba(110,220,255,0)');
      g.addColorStop(0.75, 'rgba(110,220,255,0.35)');
      g.addColorStop(1, 'rgba(110,220,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 80, 80);
      ctx.strokeStyle = 'rgba(170,240,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(40, 40, 31, 0, Math.PI * 2); ctx.stroke();
    });
  }

  // ---------- Générateur sur plateforme ----------
  makeGenerator() {
    const r = BALANCE.generator.radius;
    const s = Math.ceil(r * 2 + 24);
    this.canvas('generator', s, s, (ctx) => {
      const c = s / 2;
      const hex = (rad) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i + Math.PI / 6;
          ctx.lineTo(c + Math.cos(a) * rad, c + Math.sin(a) * rad);
        }
        ctx.closePath();
      };
      BootScene.ellipse(ctx, c + 4, c + 6, r + 4, r + 2, 'rgba(0,0,0,0.4)');
      hex(r); ctx.fillStyle = '#4b5560'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#1c2228'; ctx.stroke();
      hex(r - 6); ctx.lineWidth = 2; ctx.strokeStyle = '#8796a3'; ctx.stroke();
      // Rivets
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        BootScene.ellipse(ctx, c + Math.cos(a) * (r - 11), c + Math.sin(a) * (r - 11), 2, 2, '#b5c2cc');
      }
      // Noyau d'énergie
      const g = ctx.createRadialGradient(c, c, 2, c, c, r * 0.55);
      g.addColorStop(0, '#f2fdff');
      g.addColorStop(0.35, '#6fe3ff');
      g.addColorStop(1, 'rgba(40,120,170,0.2)');
      hex(r * 0.55); ctx.fillStyle = '#1b2228'; ctx.fill();
      BootScene.ellipse(ctx, c, c, r * 0.42, r * 0.42, g);
    });

    // Halo lumineux (ajouté en mode additif)
    this.canvas('glow', 256, 256, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, 'rgba(110,220,255,0.55)');
      g.addColorStop(0.4, 'rgba(70,160,220,0.18)');
      g.addColorStop(1, 'rgba(40,100,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    });
  }

  // ---------- Balles et flash ----------
  makeProjectiles() {
    this.canvas('bullet', 18, 6, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 18, 0);
      g.addColorStop(0, 'rgba(255,200,80,0)');
      g.addColorStop(0.6, 'rgba(255,220,120,0.9)');
      g.addColorStop(1, '#fffbe6');
      BootScene.roundRect(ctx, 0, 1, 18, 4, 2, g);
    });
    this.canvas('muzzle', 24, 24, (ctx) => {
      const g = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
      g.addColorStop(0, 'rgba(255,255,220,1)');
      g.addColorStop(0.4, 'rgba(255,200,80,0.8)');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 24, 24);
    });
  }

  // ---------- Sol : tuile de 256 px raccordable ----------
  makeGround() {
    const rnd = new Phaser.Math.RandomDataGenerator(['sol']);
    const S = 256;
    this.canvas('ground', S, S, (ctx) => {
      ctx.fillStyle = '#4d3d30';
      ctx.fillRect(0, 0, S, S);
      // Taches douces, répétées sur les bords pour un raccord invisible
      const wrap = (fn) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) fn(dx, dy); };
      for (let i = 0; i < 14; i++) {
        const x = rnd.between(0, S); const y = rnd.between(0, S); const r = rnd.between(20, 60);
        const light = rnd.frac() < 0.5;
        wrap((dx, dy) => {
          const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, light ? 'rgba(120,95,70,0.25)' : 'rgba(40,30,22,0.25)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        });
      }
      // Grain de sable
      for (let i = 0; i < 900; i++) {
        const v = rnd.frac();
        ctx.fillStyle = v < 0.5 ? 'rgba(25,18,12,0.35)' : 'rgba(150,120,90,0.3)';
        ctx.fillRect(rnd.between(0, S - 1), rnd.between(0, S - 1), rnd.between(1, 2), rnd.between(1, 2));
      }
    });
  }

  // ---------- Éléments de décor (plats, franchissables) ----------
  makeDecor() {
    const E = BootScene.ellipse;
    // Cratère
    this.canvas('crater', 128, 128, (ctx) => {
      E(ctx, 64, 66, 58, 56, 'rgba(110,85,62,0.55)');
      const g = ctx.createRadialGradient(58, 58, 4, 64, 64, 50);
      g.addColorStop(0, 'rgba(30,22,16,0.85)');
      g.addColorStop(0.7, 'rgba(45,34,25,0.7)');
      g.addColorStop(1, 'rgba(70,55,42,0.2)');
      E(ctx, 64, 64, 50, 48, g);
      ctx.strokeStyle = 'rgba(150,120,90,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(64, 64, 50, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
    });
    // Tache sombre de grande taille (variation du terrain)
    this.canvas('patch', 128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(30,22,16,0.35)');
      g.addColorStop(1, 'rgba(30,22,16,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
    this.canvas('sandpatch', 128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(160,125,85,0.3)');
      g.addColorStop(1, 'rgba(160,125,85,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
    // Lit de rivière asséchée (tampon répété le long d'une courbe)
    this.canvas('riverbed', 96, 96, (ctx) => {
      const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, 'rgba(58,46,38,0.9)');
      g.addColorStop(0.6, 'rgba(62,50,40,0.6)');
      g.addColorStop(1, 'rgba(62,50,40,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
    });
    // Cailloux
    this.sheet('pebble', 24, 24, 3, (ctx, i) => {
      const rx = [6, 8, 5][i]; const ry = [4, 6, 4][i];
      E(ctx, 13, 14, rx, ry, 'rgba(0,0,0,0.3)');
      E(ctx, 12, 12, rx, ry, ['#6b5a4a', '#5e5045', '#7a6655'][i], '#2c231b', 1.2);
      E(ctx, 11, 10.5, rx * 0.45, ry * 0.4, 'rgba(255,255,255,0.12)');
    });
    // Plantes extraterrestres
    this.sheet('plant', 40, 40, 3, (ctx, i) => {
      const colors = [['#3f6b4a', '#7fd39a'], ['#4b3f6b', '#b89cff'], ['#2f6366', '#6ff0e0']][i];
      ctx.lineCap = 'round';
      const n = 6 + i;
      for (let k = 0; k < n; k++) {
        const a = (Math.PI * 2 * k) / n + i;
        const len = 10 + ((k * 7) % 6);
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(20, 20);
        ctx.quadraticCurveTo(20 + Math.cos(a + 0.4) * len * 0.6, 20 + Math.sin(a + 0.4) * len * 0.6, 20 + Math.cos(a) * len, 20 + Math.sin(a) * len);
        ctx.stroke();
        E(ctx, 20 + Math.cos(a) * len, 20 + Math.sin(a) * len, 2, 2, colors[1]);
      }
      E(ctx, 20, 20, 3, 3, colors[0]);
    });
    // Fissure
    this.canvas('crack', 96, 32, (ctx) => {
      ctx.strokeStyle = 'rgba(20,14,10,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, 16); ctx.lineTo(20, 12); ctx.lineTo(34, 19); ctx.lineTo(52, 14); ctx.lineTo(70, 20); ctx.lineTo(94, 15);
      ctx.moveTo(34, 19); ctx.lineTo(42, 28);
      ctx.moveTo(52, 14); ctx.lineTo(58, 4);
      ctx.stroke();
    });
    // Rochers de bordure (falaise autour de la carte)
    this.sheet('cliff', 96, 96, 3, (ctx, i) => {
      const pts = 9;
      const rr = (k) => 30 + ((k * 13 + i * 7) % 14);
      const shape = (r0, dx, dy) => {
        ctx.beginPath();
        for (let k = 0; k < pts; k++) {
          const a = (Math.PI * 2 * k) / pts;
          ctx.lineTo(48 + dx + Math.cos(a) * rr(k) * r0, 48 + dy + Math.sin(a) * rr(k) * r0);
        }
        ctx.closePath();
      };
      shape(1, 4, 5); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      shape(1, 0, 0); ctx.fillStyle = ['#3e332b', '#46392f', '#383029'][i]; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#1e1812'; ctx.stroke();
      shape(0.6, -6, -6); ctx.fillStyle = 'rgba(255,240,220,0.07)'; ctx.fill();
    });
    // Zone du crash : plaques de métal, traces de brûlure, débris
    this.canvas('deck', 64, 64, (ctx) => {
      BootScene.roundRect(ctx, 1, 1, 62, 62, 3, '#3a4148', '#20262b', 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(4, 32); ctx.lineTo(60, 32); ctx.stroke();
      [[6, 6], [58, 6], [6, 58], [58, 58]].forEach(([x, y]) => E(ctx, x, y, 1.6, 1.6, '#8a949c'));
    });
    this.canvas('scorch', 128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(10,8,6,0.75)');
      g.addColorStop(0.6, 'rgba(20,15,10,0.4)');
      g.addColorStop(1, 'rgba(20,15,10,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    });
    this.sheet('debris', 40, 40, 3, (ctx, i) => {
      ctx.save();
      ctx.translate(20, 20);
      ctx.rotate(i * 0.9);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-11, -5, 24, 12);
      ctx.fillStyle = ['#6a737b', '#59616a', '#7b858e'][i];
      ctx.strokeStyle = '#22272c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-13, -6); ctx.lineTo(9, -8); ctx.lineTo(13, 2); ctx.lineTo(-4, 7); ctx.lineTo(-12, 3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    });
  }

  // ---------- Ressources à détruire (lâchent de la ferraille) ----------
  makeResources() {
    const E = BootScene.ellipse;
    const RR = BootScene.roundRect;
    const blob = (ctx, cx, cy, radii) => {
      ctx.beginPath();
      radii.forEach((r, k) => {
        const a = (Math.PI * 2 * k) / radii.length;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      });
      ctx.closePath();
    };

    // Rocher (taille de base 64 px)
    this.canvas('res-rocher', 64, 64, (ctx) => {
      const r = [24, 27, 22, 25, 28, 23, 26, 21];
      blob(ctx, 35, 37, r); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      blob(ctx, 32, 32, r); ctx.fillStyle = '#6e6256'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#2a221b'; ctx.stroke();
      blob(ctx, 28, 27, r.map((v) => v * 0.55)); ctx.fillStyle = 'rgba(255,240,220,0.13)'; ctx.fill();
      ctx.strokeStyle = 'rgba(30,22,16,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(22, 40); ctx.lineTo(31, 34); ctx.lineTo(38, 42); ctx.stroke();
      // Éclats de métal pris dans la roche (indice de ferraille)
      RR(ctx, 38, 22, 7, 4, 1, '#9aa6b0', '#2a221b', 1);
      RR(ctx, 20, 30, 5, 3, 1, '#9aa6b0', '#2a221b', 1);
    });

    // Carcasse de créature (cage thoracique)
    this.canvas('res-carcasse', 80, 80, (ctx) => {
      E(ctx, 42, 44, 30, 18, 'rgba(0,0,0,0.3)');
      ctx.lineCap = 'round';
      const bone = (draw) => {
        ctx.strokeStyle = '#3a3226'; ctx.lineWidth = 6; ctx.beginPath(); draw(); ctx.stroke();
        ctx.strokeStyle = '#d9cfb6'; ctx.lineWidth = 3.5; ctx.beginPath(); draw(); ctx.stroke();
      };
      bone(() => { ctx.moveTo(12, 40); ctx.quadraticCurveTo(40, 34, 66, 40); });
      for (let i = 0; i < 5; i++) {
        const x = 22 + i * 9;
        const len = 18 - Math.abs(i - 2) * 3;
        bone(() => { ctx.moveTo(x, 38); ctx.quadraticCurveTo(x + 8, 38 - len, x + 3, 38 - len - 4); });
        bone(() => { ctx.moveTo(x, 40); ctx.quadraticCurveTo(x + 8, 40 + len, x + 3, 40 + len + 4); });
      }
      E(ctx, 70, 40, 8, 7, '#d9cfb6', '#3a3226', 2.5);
      E(ctx, 72, 37, 1.8, 1.8, '#3a3226');
      E(ctx, 72, 43, 1.8, 1.8, '#3a3226');
    });

    // Épave (morceau de coque)
    this.canvas('res-epave', 84, 84, (ctx) => {
      ctx.save(); ctx.translate(42, 42);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-26, -16, 58, 40);
      ctx.beginPath();
      ctx.moveTo(-30, -20); ctx.lineTo(18, -24); ctx.lineTo(30, -8); ctx.lineTo(26, 16); ctx.lineTo(4, 22);
      ctx.lineTo(-8, 14); ctx.lineTo(-28, 18); ctx.closePath();
      ctx.fillStyle = '#69737c'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#1f2428'; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-28, -2); ctx.lineTo(28, -4); ctx.moveTo(-6, -22); ctx.lineTo(-4, 18); ctx.stroke();
      [[-22, -14], [12, -16], [-22, 10], [20, 8]].forEach(([x, y]) => E(ctx, x, y, 1.8, 1.8, '#b8c2ca'));
      // Rouille et tuyau tordu
      E(ctx, 10, 8, 9, 6, 'rgba(170,90,40,0.55)');
      ctx.strokeStyle = '#1f2428'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-30, -30, -10, -34); ctx.stroke();
      ctx.strokeStyle = '#8e979f'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(-30, -30, -10, -34); ctx.stroke();
      ctx.restore();
    });

    // Grosse épave (section de vaisseau)
    this.canvas('res-grosse', 160, 160, (ctx) => {
      ctx.save(); ctx.translate(80, 80);
      E(ctx, 6, 8, 62, 48, 'rgba(0,0,0,0.4)');
      // Coque
      ctx.beginPath();
      ctx.moveTo(-62, -18); ctx.quadraticCurveTo(-40, -52, 20, -46); ctx.lineTo(52, -30); ctx.lineTo(64, 4);
      ctx.lineTo(48, 34); ctx.lineTo(30, 30); ctx.lineTo(18, 46); ctx.lineTo(-22, 44); ctx.lineTo(-34, 30);
      ctx.lineTo(-58, 26); ctx.closePath();
      ctx.fillStyle = '#5a646d'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#1b1f23'; ctx.stroke();
      // Plaques
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-58, 0); ctx.lineTo(60, -2);
      ctx.moveTo(-20, -48); ctx.lineTo(-24, 44);
      ctx.moveTo(24, -45); ctx.lineTo(22, 34);
      ctx.stroke();
      // Bandes jaunes et rouille
      ctx.fillStyle = '#c9961f'; ctx.fillRect(-56, 6, 30, 7);
      ctx.fillStyle = '#1b1f23';
      for (let x = -54; x < -26; x += 8) ctx.fillRect(x, 6, 4, 7);
      E(ctx, 34, -20, 14, 9, 'rgba(170,90,40,0.55)');
      E(ctx, -38, -24, 10, 7, 'rgba(170,90,40,0.45)');
      // Hublot et réacteur
      E(ctx, 2, -22, 10, 8, '#1d2a33', '#1b1f23', 2.5);
      E(ctx, 0, -24, 4, 3, 'rgba(140,220,255,0.6)');
      E(ctx, 0, 20, 14, 14, '#2b3036', '#1b1f23', 2.5);
      E(ctx, 0, 20, 8, 8, '#3d444b');
      E(ctx, 0, 20, 3, 3, '#ff9a3c');
      // Bord arraché
      ctx.strokeStyle = '#1b1f23'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(48, 34); ctx.lineTo(42, 24); ctx.lineTo(54, 18); ctx.lineTo(46, 8); ctx.stroke();
      ctx.restore();
    });

    // Morceaux de ferraille à ramasser (3 variantes)
    this.sheet('scrap', 22, 22, 3, (ctx, i) => {
      const glow = ctx.createRadialGradient(11, 11, 0, 11, 11, 11);
      glow.addColorStop(0, 'rgba(255,214,120,0.55)');
      glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, 22, 22);
      ctx.save(); ctx.translate(11, 11); ctx.rotate(i * 1.1);
      ctx.lineWidth = 1.3; ctx.strokeStyle = '#1f2428';
      if (i === 0) { // écrou
        ctx.beginPath();
        for (let k = 0; k < 6; k++) ctx.lineTo(Math.cos(k * Math.PI / 3) * 6, Math.sin(k * Math.PI / 3) * 6);
        ctx.closePath(); ctx.fillStyle = '#c3ccd3'; ctx.fill(); ctx.stroke();
        E(ctx, 0, 0, 2.2, 2.2, '#4a535b');
      } else if (i === 1) { // plaque tordue
        ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(6, -6); ctx.lineTo(7, 3); ctx.lineTo(-5, 6); ctx.closePath();
        ctx.fillStyle = '#a9b3bb'; ctx.fill(); ctx.stroke();
        E(ctx, -2, 0, 1.3, 1.3, '#4a535b');
      } else { // boulon
        RR(ctx, -7, -2, 14, 4, 1.5, '#b7c0c7', '#1f2428', 1.3);
        RR(ctx, -8, -4, 4, 8, 1, '#d6dde2', '#1f2428', 1.3);
      }
      ctx.restore();
    });
  }

  // ---------- Constructions ----------
  makeStructures() {
    const E = BootScene.ellipse;
    const RR = BootScene.roundRect;
    // Mur : bloc de barricade métallique de 40 px (se raccorde en ligne)
    this.canvas('st-mur', 40, 40, (ctx) => {
      RR(ctx, 1, 3, 38, 36, 3, 'rgba(0,0,0,0.35)');
      RR(ctx, 1, 1, 38, 36, 3, '#6b665c', '#1e1c18', 2);
      RR(ctx, 5, 5, 30, 28, 2, '#7d776b');
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(5, 19); ctx.lineTo(35, 19); ctx.moveTo(20, 5); ctx.lineTo(20, 33); ctx.stroke();
      [[7, 7], [33, 7], [7, 31], [33, 31]].forEach(([x, y]) => E(ctx, x, y, 1.6, 1.6, '#c2bcb0'));
      // Bande jaune et noire
      ctx.save(); ctx.beginPath(); ctx.rect(5, 15, 30, 8); ctx.clip();
      for (let x = -8; x < 40; x += 8) {
        ctx.fillStyle = '#d9a521'; ctx.beginPath();
        ctx.moveTo(x, 23); ctx.lineTo(x + 4, 15); ctx.lineTo(x + 8, 15); ctx.lineTo(x + 4, 23); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });

    // Tourelle : socle fixe
    this.canvas('st-tourelle', 44, 44, (ctx) => {
      E(ctx, 24, 25, 19, 19, 'rgba(0,0,0,0.35)');
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        ctx.lineTo(22 + Math.cos(a) * 19, 22 + Math.sin(a) * 19);
      }
      ctx.closePath();
      ctx.fillStyle = '#4b555e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1b2025'; ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + Math.PI / 4;
        E(ctx, 22 + Math.cos(a) * 14, 22 + Math.sin(a) * 14, 1.8, 1.8, '#aab4bc');
      }
    });

    // Tourelle : tête pivotante (canons vers la droite), centrée dans une image de 64 px
    this.canvas('st-tourelle-tete', 64, 64, (ctx) => {
      RR(ctx, 30, 26, 28, 4, 1.5, '#2a2e33', '#111316', 1.2);
      RR(ctx, 30, 34, 28, 4, 1.5, '#2a2e33', '#111316', 1.2);
      RR(ctx, 54, 25, 5, 6, 1, '#111316');
      RR(ctx, 54, 33, 5, 6, 1, '#111316');
      RR(ctx, 19, 21, 20, 22, 5, '#6c7a44', '#1b1f14', 2);
      RR(ctx, 22, 24, 9, 16, 3, '#7f8f52');
      E(ctx, 32, 32, 4, 4, '#ff9a3c', '#1b1f14', 1.2);
      RR(ctx, 15, 25, 6, 14, 2, '#3a3f45', '#1b1f14', 1.2);
    });

    // Cercle de zone de construction (pointillés)
    this.canvas('build-cell', 40, 40, (ctx) => {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.strokeRect(2, 2, 36, 36);
    });
  }

  // Vignette sombre autour de l'écran (ambiance de nuit)
  makeVignette() {
    this.canvas('vignette', 256, 256, (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 70, 128, 128, 182);
      g.addColorStop(0, 'rgba(5,8,15,0)');
      g.addColorStop(1, 'rgba(5,8,15,0.75)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    });
  }
}
