// Densité de l'écran : le jeu est rendu en pixels physiques pour rester net
// sur les écrans haute densité (le Galaxy Z Fold 6 est autour de 2,6).
export const DPR = Math.min(window.devicePixelRatio || 1, 3);

// Les textures sont dessinées TS fois plus grandes puis réduites à l'affichage.
export const TS = Math.min(3, Math.max(1, Math.ceil(DPR)));

/** Corps physique circulaire de rayon `r` (px du monde) pour un sprite réduit de 1/TS. */
export function circleBody(obj, r) {
  obj.body.setCircle(r * TS, obj.width / 2 - r * TS, obj.height / 2 - r * TS);
  obj.body.radius = r; // Phaser ne met pas le rayon à l'échelle : on le corrige
}
