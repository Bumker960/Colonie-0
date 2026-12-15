# Colonie 0

Roguelite de tir et de survie en vue de dessus, pour mobile en paysage. La conception complète est dans [DESIGN.md](DESIGN.md).

**Version actuelle : V0.5.1 — Plein écran et appli installable**

- V0.1 : héros, deux joysticks, tir, Rampeurs qui arrivent.
- V0.2 : générateur à défendre au centre de la carte, nuits de plus en plus dures, défaite si le héros meurt ou si le générateur est détruit.
- V0.3 : cycle jour/nuit. Le jour (25 s, compte à rebours visible), on tire sur les rochers, carcasses et épaves pour récolter de la ferraille, aspirée automatiquement quand on passe à côté. Peu de ferraille près de la base ; les grosses épaves, loin, sont gardées par des Rampeurs endormis qui se réveillent si on approche (et rejoignent l'attaque à la nuit). Les ressources sont placées au hasard à chaque partie, et de nouvelles apparaissent chaque matin. La nuit, l'obscurité tombe et les Rampeurs tués lâchent aussi de la ferraille.

- V0.4 : construction avec la ferraille. Bouton « Construire » en bas au centre : on choisit Mur (4) ou Mitrailleuse (20), un aperçu vert/rouge apparaît sur une grille ; on le place en touchant ou en glissant le doigt sur la moitié droite de l'écran (le joystick de tir est en pause pendant la construction), dans la zone autour du générateur, et « Poser » le construit (on peut en poser plusieurs d'affilée). Chaque Mitrailleuse coûte 15 de plus que la précédente (20, 35, 50, 65) et on ne peut en avoir que 4. Les Rampeurs qui butent sur une construction la rongent ; près d'une construction abîmée, un bouton « Réparer » apparaît (coût selon les dégâts). La Mitrailleuse vise et tire seule sur le Rampeur éveillé le plus proche. Les balles passent par-dessus les constructions.

- V0.5 : après chaque nuit survécue, le jeu se met en pause et propose 3 bonus tirés au hasard (valables pour la partie) : Tir double, Cadence +20 %, Balles perçantes, Vitesse +15 %, Grand aimant, Tourelles +25 %, Auto-réparation, Bouclier. Certains se cumulent (compteur sur la carte), les bonus actifs s'affichent en haut à droite. Nouvelle créature à partir de la nuit 2 : le Coureur, rapide et fragile, qui vise toujours le héros.

- V0.5.1 : plein écran et paysage verrouillé dès le premier toucher ; le jeu s'installe comme une appli (icône sur l'écran d'accueil, lancement direct en plein écran) et fonctionne hors connexion une fois chargé.

Les Rampeurs foncent sur le générateur, mais attaquent le héros s'il passe trop près. Une flèche au bord de l'écran indique la direction du générateur quand il est hors champ (elle devient rouge s'il est attaqué).

## Jouer

- **Téléphone (paysage)** : pouce gauche = se déplacer, pouce droit = viser et tirer (le tir part dès que le joystick droit dépasse la zone morte). Chaque joystick apparaît là où le pouce se pose, sur sa moitié d'écran.
- **Installer sur le téléphone (Chrome)** : ouvrir le jeu, puis toucher le bouton « 📲 Installer » en bas de l'écran (ou menu ⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application »). L'icône Colonie 0 lance le jeu directement en plein écran, même sans réseau. Les mises à jour se téléchargent automatiquement à la prochaine ouverture avec du réseau.
- **Ordinateur (test)** : ZQSD / WASD / flèches pour bouger, clic gauche maintenu pour tirer vers la souris.

## Équilibrage

Toutes les valeurs de gameplay sont dans [`src/config/balance.json`](src/config/balance.json) : vie et vitesse du héros, vie du générateur, cadence et dégâts du tir, vie, vitesse et morsures des Rampeurs, nombre de Rampeurs par nuit et montée en difficulté (section `nights`), durée du jour (`day`), aimant à ferraille (`scrap`), ressources à détruire : vie, ferraille lâchée, nombre, distance à la base et gardiens (`resources`), Coureur (`coureur`), liste des bonus et leurs effets (`bonuses`), zone de construction et réparation (`build`), coût, vie, portée et cadence des constructions (`structures`), taille des joysticks. Il suffit de modifier ce fichier puis de fusionner sur `main`.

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
  scenes/UIScene.js       interface : joysticks, barres, boutons de construction, messages, écran de fin
  world/MapBuilder.js     décor de la carte (toujours identique)
  world/Resources.js      rochers, carcasses et épaves à détruire
  world/Scrap.js          ferraille au sol et aimant
  world/Structures.js     murs et tourelles : placement, dégâts, réparation, tir automatique
```

Visuels : tout est dessiné par le code (API Canvas) dans `BootScene.js`, sans fichier image. Le soldat, les Rampeurs et le générateur sont des sprites animés vus de dessus ; la carte (`world/MapBuilder.js`) est toujours la même : zone du crash et plateforme au centre, sillon de brûlure, champ de cratères au nord-est, lit de rivière asséchée au sud, végétation extraterrestre et falaises en bordure. Le décor est purement visuel (aucune collision).

Le jeu est rendu à la densité réelle de l'écran (`display.js`) pour rester net sur le Fold : les textures sont dessinées 2 à 3 fois plus grandes puis réduites.

Les balles et les Rampeurs sont réutilisés via des pools (aucune création d'objet pendant le jeu une fois les pools remplis).

## Déploiement

Chaque fusion sur `main` construit et publie le jeu sur GitHub Pages (workflow `.github/workflows/deploy.yml`).

**Réglage unique à faire une fois** : sur GitHub, *Settings → Pages → Build and deployment → Source : GitHub Actions*.

Lien du jeu : https://bumker960.github.io/Colonie-0/
