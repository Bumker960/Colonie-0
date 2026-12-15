import Phaser from 'phaser';
import { DPR } from '../display.js';

/**
 * Joystick virtuel tactile, attaché à une moitié de l'écran ('left' ou 'right').
 * En mode flottant, la base apparaît là où le pouce se pose.
 * `value` : vecteur de -1 à 1 par axe, `force` : norme de 0 à 1.
 * Les positions sont en px CSS ; les pointeurs (en px physiques) sont divisés par DPR.
 */
export class VirtualJoystick {
  // isBlocked(pointer) : vrai si le doigt est posé sur un bouton de l'interface
  constructor(scene, side, cfg, isBlocked = () => false) {
    this.scene = scene;
    this.isBlocked = isBlocked;
    this.side = side;
    this.cfg = cfg;
    this.pointerId = null;
    this.value = new Phaser.Math.Vector2(0, 0);
    this.force = 0;

    this.base = scene.add.circle(0, 0, cfg.joystickRadius, 0xffffff, 0.08)
      .setStrokeStyle(3, 0xffffff, 0.35).setDepth(1000);
    this.knob = scene.add.circle(0, 0, cfg.knobRadius, side === 'left' ? 0x6fd08c : 0xffc857, 0.6)
      .setDepth(1001);

    this.resetPosition();
    this.setIdle();

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    scene.scale.on('resize', this.resetPosition, this);
    // Le gestionnaire de redimensionnement est global : on le retire quand la scène s'arrête.
    scene.events.once('shutdown', () => scene.scale.off('resize', this.resetPosition, this));
  }

  get active() { return this.pointerId !== null; }

  restPosition() {
    const width = this.scene.scale.width / DPR;
    const height = this.scene.scale.height / DPR;
    const m = this.cfg.joystickRadius + 40;
    return { x: this.side === 'left' ? m : width - m, y: height - m };
  }

  resetPosition() {
    if (this.active) return;
    const p = this.restPosition();
    this.base.setPosition(p.x, p.y);
    this.knob.setPosition(p.x, p.y);
  }

  ownsPointer(pointer) {
    const half = this.scene.scale.width / 2;
    return this.side === 'left' ? pointer.x < half : pointer.x >= half; // px physiques des deux côtés
  }

  onDown(pointer) {
    if (!pointer.wasTouch || this.active || !this.ownsPointer(pointer) || this.isBlocked(pointer)) return;
    this.pointerId = pointer.id;
    if (this.cfg.floating) {
      this.base.setPosition(pointer.x / DPR, pointer.y / DPR);
      this.knob.setPosition(pointer.x / DPR, pointer.y / DPR);
    }
    this.base.setAlpha(1);
    this.knob.setAlpha(1);
    this.update(pointer);
  }

  onMove(pointer) {
    if (pointer.id === this.pointerId) this.update(pointer);
  }

  onUp(pointer) {
    if (pointer.id !== this.pointerId) return;
    this.pointerId = null;
    this.value.set(0, 0);
    this.force = 0;
    this.resetPosition();
    this.setIdle();
  }

  update(pointer) {
    const r = this.cfg.joystickRadius;
    const dx = pointer.x / DPR - this.base.x;
    const dy = pointer.y / DPR - this.base.y;
    const dist = Math.min(Math.hypot(dx, dy), r);
    const angle = Math.atan2(dy, dx);
    this.knob.setPosition(this.base.x + Math.cos(angle) * dist, this.base.y + Math.sin(angle) * dist);
    this.force = dist / r;
    this.value.set(Math.cos(angle) * this.force, Math.sin(angle) * this.force);
  }

  setVisible(v) {
    this.base.setVisible(v);
    this.knob.setVisible(v);
  }

  setIdle() {
    this.base.setAlpha(this.cfg.restAlpha);
    this.knob.setAlpha(this.cfg.restAlpha);
  }
}
