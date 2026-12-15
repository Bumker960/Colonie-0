import Phaser from 'phaser';
import { DPR } from './display.js';
import { BootScene } from './scenes/BootScene.js';
import { GameScene } from './scenes/GameScene.js';
import { UIScene } from './scenes/UIScene.js';
import { setupPwa } from './pwa.js';

const size = () => ({ w: Math.round(window.innerWidth * DPR), h: Math.round(window.innerHeight * DPR) });
const { w, h } = size();

// Exposé pour le débogage depuis la console du navigateur.
window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0b0f14',
  scale: {
    mode: Phaser.Scale.NONE,
    width: w,
    height: h,
    zoom: 1 / DPR, // canvas en pixels physiques, affiché à la taille CSS de la fenêtre
  },
  physics: { default: 'arcade', arcade: { debug: false } },
  input: { activePointers: 4 }, // deux pouces + marge
  scene: [BootScene, GameScene, UIScene],
});

window.addEventListener('resize', () => {
  const s = size();
  window.__game.scale.resize(s.w, s.h);
  window.__game.scale.setZoom(1 / DPR);
});

setupPwa(window.__game);
