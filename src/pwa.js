/**
 * Confort sur téléphone :
 * - plein écran et paysage verrouillé au premier toucher (et après une sortie du plein écran) ;
 * - installation comme une appli (icône sur l'écran d'accueil) et jeu hors connexion.
 * L'interface lit `canInstall` dans le registre du jeu et appelle `promptInstall()`.
 */
let deferredInstall = null;

// (display-mode: fullscreen) est aussi vrai dans le navigateur passé en plein écran :
// on ne le compte comme « installé » que hors plein écran demandé par la page.
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches
  || (window.matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement);

function lockLandscape() {
  if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
}

function enterFullscreen() {
  const el = document.documentElement;
  if (document.fullscreenElement || !document.fullscreenEnabled || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).then(lockLandscape).catch(() => {});
}

export function promptInstall(game) {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  deferredInstall.userChoice.finally(() => {
    deferredInstall = null;
    game.registry.set('canInstall', false);
  });
}

export function setupPwa(game) {
  game.registry.set('canInstall', false);

  // Le navigateur n'autorise le plein écran qu'en réponse à un geste du joueur
  window.addEventListener('pointerdown', enterFullscreen, { capture: true });
  if (isInstalled()) lockLandscape();

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    game.registry.set('canInstall', !isInstalled());
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    game.registry.set('canInstall', false);
  });

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}
