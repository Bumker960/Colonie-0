# Colonie 0

Roguelite de tir et de survie en vue de dessus, pour mobile en paysage. La conception complète est dans [DESIGN.md](DESIGN.md).

**Version actuelle : V0.1 — Bouger et tirer** (héros, deux joysticks, tir, Rampeurs qui arrivent).

## Jouer

- **Téléphone (paysage)** : pouce gauche = se déplacer, pouce droit = viser et tirer (le tir part dès que le joystick droit dépasse la zone morte). Chaque joystick apparaît là où le pouce se pose, sur sa moitié d'écran.
- **Ordinateur (test)** : ZQSD / WASD / flèches pour bouger, clic gauche maintenu pour tirer vers la souris.

## Équilibrage

Toutes les valeurs de gameplay sont dans [`src/config/balance.json`](src/config/balance.json) : vitesse du héros, cadence et dégâts du tir, vie et vitesse des Rampeurs, rythme des apparitions, taille des joysticks. Il suffit de modifier ce fichier puis de fusionner sur `main`.

## Développement

```bash
npm install
npm run dev      # serveur local, accessible depuis le téléphone sur le même Wi-Fi
npm run build    # build de production dans dist/
```

Structure :

```
src/
  main.js                 configuration Phaser
  config/balance.json     valeurs d'équilibrage
  input/VirtualJoystick.js
  scenes/BootScene.js     génération des textures (formes simples)
  scenes/GameScene.js     boucle de jeu V0.1
```

Les balles et les Rampeurs sont réutilisés via des pools (aucune création d'objet pendant le jeu une fois les pools remplis).

## Déploiement

Chaque fusion sur `main` construit et publie le jeu sur GitHub Pages (workflow `.github/workflows/deploy.yml`).

**Réglage unique à faire une fois** : sur GitHub, *Settings → Pages → Build and deployment → Source : GitHub Actions*.

Lien du jeu : https://bumker960.github.io/Colonie-0/
