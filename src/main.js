import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { GameScene } from './scenes/GameScene.js';

// Exposé pour le débogage depuis la console du navigateur.
window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0b0f14',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  physics: { default: 'arcade', arcade: { debug: false } },
  input: { activePointers: 4 }, // deux pouces + marge
  scene: [BootScene, GameScene],
});
