# Colonie 0

Roguelite de tir et de survie en vue de dessus, pour mobile en paysage. La conception complète est dans [DESIGN.md](DESIGN.md).

**Version actuelle : V0.3 — Jour/nuit et ferraille**

- V0.1 : héros, deux joysticks, tir, Rampeurs qui arrivent.
- V0.2 : générateur à défendre au centre de la carte, nuits de plus en plus dures, défaite si le héros meurt ou si le générateur est détruit.
- V0.3 : cycle jour/nuit. Le jour (75 s, compte à rebours visible), on tire sur les rochers, carcasses et épaves pour récolter de la ferraille, aspirée automatiquement quand on passe à côté. Peu de ferraille près de la base ; les grosses épaves, loin, sont gardées par des Rampeurs endormis qui se réveillent si on approche (et rejoignent l'attaque à la nuit). Les ressources sont placées au hasard à chaque partie, et de nouvelles apparaissent chaque matin. La nuit, l'obscurité tombe et les Rampeurs tués lâchent aussi de la ferraille.

La ferraille est seulement comptée pour l'instant : elle servira à construire en V0.4.

Les Rampeurs foncent sur le générateur, mais attaquent le héros s'il passe trop près. Une flèche au bord de l'écran indique la direction du générateur quand il est hors champ (elle devient rouge s'il est attaqué).

## Jouer

- **Téléphone (paysage)** : pouce gauche = se déplacer, pouce droit = viser et tirer (le tir part dès que le joystick droit dépasse la zone morte). Chaque joystick apparaît là où le pouce se pose, sur sa moitié d'écran.
- **Ordinateur (test)** : ZQSD / WASD / flèches pour bouger, clic gauche maintenu pour tirer vers la souris.

## Équilibrage

Toutes les valeurs de gameplay sont dans [`src/config/balance.json`](src/config/balance.json) : vie et vitesse du héros, vie du générateur, cadence et dégâts du tir, vie, vitesse et morsures des Rampeurs, nombre de Rampeurs par nuit et montée en difficulté (section `nights`), durée du jour (`day`), aimant à ferraille (`scrap`), ressources à détruire : vie, ferraille lâchée, nombre, distance à la base et gardiens (`resources`), taille des joysticks. Il suffit de modifier ce fichier puis de fusionner sur `main`.

## Développement

```bash
npm install
npm run dev      # serveur local, accessible depuis le téléphone sur le même Wi-Fi
npm run build    # build de production dans dist/
```

Structure :

```
src/
  main.js                 configuration Phaser (rendu haute densité)
  display.js              densité d'écran et échelle des textures
  config/balance.json     valeurs d'équilibrage
  input/VirtualJoystick.js
  scenes/BootScene.js     dessin de toutes les textures et animations
  scenes/GameScene.js     monde : héros, Rampeurs, générateur, nuits, défaite
  scenes/UIScene.js       interface : joysticks, barres, messages, écran de fin
  world/MapBuilder.js     décor de la carte (toujours identique)
  world/Resources.js      rochers, carcasses et épaves à détruire
  world/Scrap.js          ferraille au sol et aimant
```

Visuels : tout est dessiné par le code (API Canvas) dans `BootScene.js`, sans fichier image. Le soldat, les Rampeurs et le générateur sont des sprites animés vus de dessus ; la carte (`world/MapBuilder.js`) est toujours la même : zone du crash et plateforme au centre, sillon de brûlure, champ de cratères au nord-est, lit de rivière asséchée au sud, végétation extraterrestre et falaises en bordure. Le décor est purement visuel (aucune collision).

Le jeu est rendu à la densité réelle de l'écran (`display.js`) pour rester net sur le Fold : les textures sont dessinées 2 à 3 fois plus grandes puis réduites.

Les balles et les Rampeurs sont réutilisés via des pools (aucune création d'objet pendant le jeu une fois les pools remplis).

## Déploiement

Chaque fusion sur `main` construit et publie le jeu sur GitHub Pages (workflow `.github/workflows/deploy.yml`).

**Réglage unique à faire une fois** : sur GitHub, *Settings → Pages → Build and deployment → Source : GitHub Actions*.

Lien du jeu : https://bumker960.github.io/Colonie-0/
