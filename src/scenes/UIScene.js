import Phaser from 'phaser';
import BALANCE from '../config/balance.json';
import { DPR, TS } from '../display.js';
import { VirtualJoystick } from '../input/VirtualJoystick.js';
import { promptInstall } from '../pwa.js';

const {
  hero: H, generator: G, controls: C, structures: ST, bonuses: BN,
} = BALANCE;
const FONT = 'system-ui, sans-serif';

/**
 * Interface affichée par-dessus le monde : joysticks, barres de vie, compteur de nuits,
 * messages et écran de défaite. Les coordonnées sont en px CSS (la caméra est zoomée de DPR).
 */
export class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  get W() { return this.scale.width / DPR; }
  get H() { return this.scale.height / DPR; }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(DPR);
    this.game$ = this.scene.get('Game');
    this.lastBanner = null;
    this.overShown = false;

    const style = (size, color = '#e8eef0') => ({
      fontFamily: FONT, fontSize: `${size}px`, color, resolution: DPR,
      stroke: '#0b0f14', strokeThickness: 3,
    });
    this.style = style;

    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0);
    this.gfx = this.add.graphics();
    this.nightText = this.add.text(16, 10, '', style(22));
    this.infoText = this.add.text(16, 38, '', style(14, '#b9c7cf'));
    this.heroLabel = this.add.text(0, 6, 'Héros', style(12, '#b9c7cf'));
    this.genLabel = this.add.text(0, 6, 'Générateur', style(12, '#b9c7cf'));
    this.version = this.add.text(0, 8, 'V0.5.1', style(11, '#7d8f99')).setOrigin(1, 0);
    this.scrapIcon = this.add.image(0, 0, 'scrap', 0).setScale(1.3 / TS);
    this.scrapText = this.add.text(0, 0, '0', style(20, '#ffd678')).setOrigin(1, 0.5);
    this.lastScrap = 0;
    this.bonusText = this.add.text(0, 0, '', { fontSize: '15px', resolution: DPR }).setOrigin(1, 0);
    this.bannerTitle = this.add.text(0, 0, '', style(34, '#ffffff')).setOrigin(0.5).setAlpha(0);
    this.bannerSub = this.add.text(0, 0, '', style(16, '#e8eef0')).setOrigin(0.5).setAlpha(0);

    this.createButtons();
    this.createBonusCards();
    const blocked = (pointer) => !!this.buttonAt(pointer) || this.game$.state === 'bonus';
    this.moveStick = new VirtualJoystick(this, 'left', C, blocked);
    // En mode construction, la moitié droite sert à placer l'aperçu au doigt (pas de tir)
    this.aimStick = new VirtualJoystick(this, 'right', C, (p) => blocked(p) || this.game$.structures.mode);
    this.cursorPointer = null;
    this.input.on('pointerdown', (pointer) => {
      if (this.game$.state === 'bonus') {
        const card = this.cardAt(pointer);
        if (card && this.time.now >= this.cardsReadyAt) this.game$.chooseBonus(card.key);
        return;
      }
      const b = this.buttonAt(pointer);
      if (b) {
        if (b.enabled) b.onTap();
        return;
      }
      if (this.game$.structures.mode && pointer.x >= this.scale.width / 2) {
        this.cursorPointer = pointer.id;
        this.moveCursor(pointer);
      }
    });
    this.input.on('pointermove', (pointer) => {
      if (pointer.id === this.cursorPointer && pointer.isDown) this.moveCursor(pointer);
    });
    this.input.on('pointerup', (pointer) => {
      if (pointer.id === this.cursorPointer) this.cursorPointer = null;
    });
  }

  // Place l'aperçu de construction sous le doigt
  moveCursor(pointer) {
    if (!this.game$.structures.mode) return;
    const p = this.game$.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.game$.structures.setCursor(p.x, p.y);
  }

  // ---------- Choix d'un bonus (3 cartes) ----------
  createBonusCards() {
    this.cardsShownFor = null;
    this.cardsReadyAt = 0;
    this.cardDim = this.add.rectangle(0, 0, 10, 10, 0x05080f, 0.72).setOrigin(0).setVisible(false);
    this.cardTitle = this.add.text(0, 0, 'Choisis un bonus', this.style(26, '#ffd678')).setOrigin(0.5).setVisible(false);
    this.cards = [0, 1, 2].map(() => ({
      key: null, x: 0, y: 0, w: 0, h: 0, visible: false,
      gfx: this.add.graphics(),
      icon: this.add.text(0, 0, '', { fontSize: '34px', resolution: DPR }).setOrigin(0.5),
      name: this.add.text(0, 0, '', this.style(17)).setOrigin(0.5),
      desc: this.add.text(0, 0, '', { ...this.style(13, '#cfe3d4'), align: 'center' }).setOrigin(0.5, 0),
      stack: this.add.text(0, 0, '', this.style(11, '#8aa3b3')).setOrigin(0.5),
    }));
  }

  cardAt(pointer) {
    const x = pointer.x / DPR;
    const y = pointer.y / DPR;
    return this.cards.find((c) => c.visible && x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  }

  layoutBonusCards(g$, W, HH) {
    const choices = g$.state === 'bonus' ? g$.bonusChoices : null;
    const show = !!choices;
    this.cardDim.setVisible(show).setSize(W, HH);
    this.cardTitle.setVisible(show).setPosition(W / 2, HH * 0.17);
    if (show && this.cardsShownFor !== choices) {
      this.cardsShownFor = choices;
      this.cardsReadyAt = this.time.now + 500; // évite un choix par un tap involontaire
    }
    const n = show ? choices.length : 0;
    const gap = 14;
    const w = Math.min(210, (W - 40 - gap * 2) / 3);
    const h = Math.min(170, HH * 0.55);
    const x0 = W / 2 - (n * w + (n - 1) * gap) / 2;
    const y = HH * 0.17 + 26;
    const ready = this.time.now >= this.cardsReadyAt;
    this.cards.forEach((c, i) => {
      c.visible = i < n;
      [c.icon, c.name, c.desc, c.stack].forEach((t) => t.setVisible(c.visible));
      c.gfx.clear();
      if (!c.visible) return;
      const key = choices[i];
      const b = BN.list[key];
      Object.assign(c, { key, x: x0 + i * (w + gap), y, w, h });
      c.gfx.fillStyle(0x16222b, ready ? 0.96 : 0.7).fillRoundedRect(c.x, c.y, w, h, 14);
      c.gfx.lineStyle(2, 0xffc857, ready ? 0.9 : 0.3).strokeRoundedRect(c.x, c.y, w, h, 14);
      c.icon.setText(b.icon).setPosition(c.x + w / 2, c.y + 34);
      c.name.setText(b.name).setPosition(c.x + w / 2, c.y + 72);
      c.desc.setText(b.description).setPosition(c.x + w / 2, c.y + 88).setWordWrapWidth(w - 16);
      const have = g$.bonusStacks[key] || 0;
      c.stack.setText(b.maxStacks > 1 ? `${have}/${b.maxStacks}` : '').setPosition(c.x + w / 2, c.y + h - 14);
    });
  }

  // ---------- Boutons (construction, réparation) ----------
  createButtons() {
    this.buttons = [];
    this.buildStatus = this.add.text(0, 0, '', this.style(13, '#ffb3a0')).setOrigin(0.5, 1);
    const g$ = this.game$;
    const add = (id, w, onTap) => {
      const gfx = this.add.graphics();
      const label = this.add.text(0, 0, '', this.style(15)).setOrigin(0.5);
      const b = { id, w, h: 42, x: 0, y: 0, visible: false, enabled: true, selected: false, gfx, label, onTap };
      this.buttons.push(b);
      return b;
    };
    this.btn = {
      install: add('install', 118, () => promptInstall(this.game)),
      build: add('build', 128, () => g$.toggleBuild()),
      repair: add('repair', 128, () => g$.repairNearby()),
      cancel: add('cancel', 46, () => g$.toggleBuild()),
      mur: add('mur', 96, () => g$.selectBuild('mur')),
      mitrailleuse: add('mitrailleuse', 176, () => g$.selectBuild('mitrailleuse')),
      place: add('place', 96, () => g$.confirmBuild()),
    };
  }

  buttonAt(pointer) {
    const x = pointer.x / DPR;
    const y = pointer.y / DPR;
    return this.buttons.find((b) => b.visible && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  }

  layoutButtons(g$, W, HH) {
    const st = g$.structures;
    const B = this.btn;
    const scrap = g$.scrap.total;
    const playing = g$.state === 'day' || g$.state === 'night';
    const repairZone = playing && !st.mode ? st.repairTarget() : null;
    const show = (b, v) => { b.visible = v; };

    show(B.install, playing && !st.mode && !!this.registry.get('canInstall'));
    B.install.label.setText('📲 Installer');
    show(B.build, playing && !st.mode && st.canBuildNow());
    show(B.repair, !!repairZone);
    ['cancel', 'mur', 'mitrailleuse', 'place'].forEach((k) => show(B[k], playing && st.mode));

    B.build.label.setText('🔨 Construire');
    if (repairZone) {
      const c = st.repairCost(repairZone.st);
      B.repair.label.setText(`🔧 Réparer · ${c}`);
      B.repair.enabled = scrap >= c;
    }
    B.cancel.label.setText('✕');
    B.mur.label.setText(`${ST.mur.name} · ${ST.mur.cost}`);
    const mt = ST.mitrailleuse;
    B.mitrailleuse.label.setText(st.isMaxed('mitrailleuse')
      ? `${mt.name} · max`
      : `${mt.name} · ${st.cost('mitrailleuse')} (${st.count('mitrailleuse')}/${mt.maxCount})`);
    B.mur.selected = st.selected === 'mur';
    B.mitrailleuse.selected = st.selected === 'mitrailleuse';
    B.mur.enabled = true;
    B.mitrailleuse.enabled = true;
    B.place.label.setText('✔ Poser');
    B.place.enabled = st.placement.ok;

    // Rangée centrée en bas de l'écran, entre les deux joysticks
    const row = this.buttons.filter((b) => b.visible);
    const gap = 8;
    const total = row.reduce((sum, b) => sum + b.w, 0) + gap * (row.length - 1);
    let x = W / 2 - total / 2;
    row.forEach((b) => { b.x = x; b.y = HH - b.h - 12; x += b.w + gap; });

    this.buttons.forEach((b) => this.drawButton(b));
    this.buildStatus.setVisible(st.mode).setPosition(W / 2, HH - 62)
      .setColor(st.placement.ok ? '#cfe3d4' : '#ffb3a0')
      .setText(st.mode && !st.placement.ok ? st.placement.reason : 'Touche l\'écran à droite pour placer');
  }

  drawButton(b) {
    const g = b.gfx.clear();
    b.label.setVisible(b.visible);
    if (!b.visible) return;
    const fill = b.selected ? 0xffc857 : b.id === 'place' && b.enabled ? 0x3f9d5a : 0x1d2830;
    g.fillStyle(fill, b.enabled ? 0.85 : 0.4).fillRoundedRect(b.x, b.y, b.w, b.h, 10);
    g.lineStyle(2, 0xffffff, b.enabled ? 0.45 : 0.15).strokeRoundedRect(b.x, b.y, b.w, b.h, 10);
    b.label.setPosition(b.x + b.w / 2, b.y + b.h / 2).setAlpha(b.enabled ? 1 : 0.45)
      .setColor(b.selected ? '#1b1f14' : '#ffffff')
      .setStroke('#0b0f14', b.selected ? 0 : 3);
  }

  update(time) {
    const g$ = this.game$;
    if (!g$.hero) return;
    const { W, H: HH } = this;
    const g = this.gfx.clear();
    this.vignette.setDisplaySize(W, HH);

    if (g$.banner !== this.lastBanner) {
      this.lastBanner = g$.banner;
      this.showBanner(g$.banner.title, g$.banner.sub);
    }

    const active = g$.toSpawn + g$.toSpawnCoureurs + g$.rampeurs.countActive(true);
    if (g$.state === 'over') {
      this.nightText.setText(`Nuit ${g$.night}`);
      this.infoText.setText(`☠ ${g$.kills}`);
    } else if (g$.state === 'night') {
      this.nightText.setText(`Nuit ${g$.night}`);
      this.infoText.setText(`Créatures restantes : ${active}   ☠ ${g$.kills}`);
    } else if (g$.state === 'bonus') {
      this.nightText.setText(`Nuits survécues : ${g$.nightsSurvived}`);
      this.infoText.setText(`☠ ${g$.kills}`);
    } else {
      this.nightText.setText(`Jour ${g$.day}`);
      const s = Math.max(0, Math.ceil((g$.dayEndsAt - g$.time.now) / 1000));
      const clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      this.infoText.setText(`Nuit ${g$.night + 1} dans ${clock}   ☠ ${g$.kills}`);
      this.infoText.setColor(g$.duskWarned ? '#ff8a6b' : '#b9c7cf');
    }
    if (g$.state !== 'day') this.infoText.setColor('#b9c7cf');

    // Compteur de ferraille (petit rebond à chaque ramassage)
    this.scrapText.setPosition(W - 16, 44).setText(String(g$.scrap.total));
    this.scrapIcon.setPosition(W - 30 - this.scrapText.width, 44);
    if (g$.scrap.total !== this.lastScrap) {
      this.lastScrap = g$.scrap.total;
      this.tweens.killTweensOf(this.scrapText);
      this.scrapText.setScale(1.3);
      this.tweens.add({ targets: this.scrapText, scale: 1, duration: 150 });
    }

    // Barres de vie (en haut, au centre)
    const bw = Math.min(200, W * 0.22);
    const x0 = W / 2 - bw - 10;
    const x1 = W / 2 + 10;
    const hitRecently = g$.time.now - g$.generatorHitAt < 150;
    this.drawBar(g, x0, 24, bw, g$.hero.hp / H.maxHp, 0x6fd08c);
    this.drawBar(g, x1, 24, bw, g$.generator.hp / G.maxHp, hitRecently ? 0xff6b6b : 0x5fd6ff);
    this.heroLabel.setX(x0);
    this.genLabel.setX(x1);
    this.version.setX(W - 10);

    this.drawGeneratorPointer(g, W, HH, g$);
    this.bannerTitle.setPosition(W / 2, HH * 0.3);
    this.bannerSub.setPosition(W / 2, HH * 0.3 + 34);

    this.layoutButtons(g$, W, HH);
    this.layoutBonusCards(g$, W, HH);
    this.moveStick.setVisible(g$.state !== 'bonus' && !this.overShown);
    // Bonus actifs, sous le compteur de ferraille
    const owned = Object.entries(g$.bonusStacks).map(([k, n]) => BN.list[k].icon + (n > 1 ? `×${n}` : ''));
    this.bonusText.setText(owned.join(' ')).setPosition(W - 12, 64);
    if (!this.overShown) this.aimStick.setVisible(!g$.structures.mode && g$.state !== 'bonus');
    if (g$.state === 'over' && !this.overShown) this.showGameOver(g$);
  }

  drawBar(g, x, y, w, ratio, color) {
    g.fillStyle(0x000000, 0.5).fillRoundedRect(x, y, w, 12, 4);
    g.fillStyle(color, 1).fillRoundedRect(x, y, Math.max(0, w * ratio), 12, 4);
    g.lineStyle(1, 0xffffff, 0.25).strokeRoundedRect(x, y, w, 12, 4);
  }

  // Flèche au bord de l'écran vers le générateur quand il est hors champ
  drawGeneratorPointer(g, width, height, g$) {
    const view = g$.cameras.main.worldView;
    const gen = g$.generator;
    if (view.contains(gen.x, gen.y)) return;
    // 1 px du monde = 1 px CSS (caméra du monde zoomée de DPR)
    const sx = gen.x - view.x;
    const sy = gen.y - view.y;
    const cx = width / 2;
    const cy = height / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    const m = 34;
    const k = Math.min((cx - m) / Math.abs(Math.cos(a) || 1e-6), (cy - m) / Math.abs(Math.sin(a) || 1e-6));
    const px = cx + Math.cos(a) * k;
    const py = cy + Math.sin(a) * k;
    const hit = g$.time.now - g$.generatorHitAt < 400;
    g.fillStyle(hit ? 0xff6b6b : 0x5fd6ff, hit ? 0.95 : 0.75);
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

  showGameOver(g$) {
    this.overShown = true;
    [this.moveStick, this.aimStick].forEach((s) => s.setVisible(false));
    this.tweens.killTweensOf([this.bannerTitle, this.bannerSub]);
    this.bannerTitle.setAlpha(0);
    this.bannerSub.setAlpha(0);

    const { W, H: HH } = this;
    this.add.rectangle(0, 0, W, HH, 0x000000, 0.65).setOrigin(0);
    const t = (y, txt, size, color) => this.add.text(W / 2, y, txt, this.style(size, color)).setOrigin(0.5);
    t(HH * 0.3, 'Partie perdue', 38, '#ff6b6b');
    t(HH * 0.3 + 44, g$.overReason, 18, '#e8eef0');
    t(HH * 0.3 + 84, `Nuits survécues : ${g$.nightsSurvived}   ·   Rampeurs tués : ${g$.kills}   ·   Ferraille : ${g$.scrap.total}`, 18, '#ffffff');
    const again = t(HH * 0.3 + 140, 'Touchez l\'écran pour rejouer', 16, '#ffc857').setAlpha(0);

    // Petit délai pour éviter de relancer par un tap involontaire
    this.time.delayedCall(900, () => {
      again.setAlpha(1);
      this.input.once('pointerdown', () => g$.restartGame());
    });
  }
}
