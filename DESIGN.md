# Colonie 0 — Fiche de conception

Jeu mobile 2D personnel (pour Jimmy uniquement), codé avec l'IA. Ce fichier est la référence du projet : toute IA qui travaille dessus doit le lire avant de coder et respecter la feuille de route.

## Concept

Roguelite de tir et de survie, vue de dessus, avec défense de base.
Le héros s'est écrasé sur une planète hostile (ambiance SF / post-apo). Il doit survivre le plus de nuits possible en défendant sa base contre des vagues de créatures.

- **Ambiance** : fun et nerveuse (beaucoup d'ennemis, explosions, rythme rapide)
- **Joueurs** : solo uniquement
- **But** : survivre le plus longtemps possible et battre son record (pas de fin)
- **Durée d'une partie réussie** : environ 25 à 30 minutes ; la difficulté monte à chaque nuit

## Boucle de jeu

### Le jour (très court : environ 25 s, compte à rebours visible — choix validé après test sur téléphone)
- Le héros sort de la base pour récolter de la **ferraille** (seule ressource du jeu).
- La ferraille s'obtient en **tirant** sur des épaves, rochers et carcasses, qui la lâchent.
- **Ramassage automatique** : la ferraille est aspirée quand le héros passe à proximité (aimant).
- **Risque / récompense** : peu de ferraille et zone sûre près de la base ; grosses épaves gardées par des créatures loin de la base.
- Le héros revient construire et réparer : murs, tourelles.
- Les ressources sont placées au hasard à chaque partie.

### La nuit
- Vagues de créatures qui attaquent la base.
- Le héros défend en tirant lui-même et grâce aux tourelles placées.
- Les créatures tuées lâchent aussi de la ferraille.

### Après chaque nuit
- Le joueur choisit **1 bonus parmi 3** tirés au hasard (valable pour la partie en cours).

### Défaite
- Si le **héros meurt** → partie perdue.
- Si le **générateur de la base est détruit** → partie perdue.
- Le héros doit être assez solide au début pour que les premières parties ne soient pas frustrantes.

### Entre deux parties (progression permanente)
- La ferraille rapportée sert à des améliorations permanentes du héros et de la base.

## Carte
- Toujours la **même carte** (on apprend le terrain), avec la base au centre.
- La variété vient des bonus aléatoires, des événements surprises et des ressources placées au hasard.

## Contrôles
- Téléphone en **paysage**, deux mains.
- **Deux joysticks virtuels** : gauche = déplacement, droite = viser et tirer.
- Appareil de test principal : Samsung Galaxy Z Fold 6.

## Contenu prévu

### Créatures
| Nom | Rôle |
|---|---|
| Rampeur | Lent, nombreux, fonce sur la base |
| Coureur | Rapide, fragile, vise le héros |
| Cracheur | Tire de loin sur les murs et tourelles |
| Colosse | Tank très résistant, arrive en fin de vague |

### Tourelles
| Nom | Rôle |
|---|---|
| Mitrailleuse | Tir rapide, faibles dégâts, polyvalente |
| Canon | Tir lent, dégâts de zone |
| Tesla | Arc électrique entre plusieurs ennemis proches |

### Bonus pendant la partie (exemples)
- Tir double
- Cadence de tir +20 %
- Balles perçantes
- Vitesse de déplacement +15 %
- Aimant à ferraille plus grand
- Dégâts des tourelles +25 %
- Réparation automatique des murs
- Bouclier qui encaisse un coup toutes les 10 s

### Améliorations permanentes
- Héros : vie, dégâts, vitesse
- Base : solidité du générateur, ferraille de départ
- Déblocages : tourelle Canon, puis Tesla, nouvelles armes pour le héros

### Événements surprises
- Tempête : visibilité réduite pendant la nuit
- Pluie de météores : grosses épaves qui apparaissent sur la carte
- Ravitaillement : caisse qui tombe loin de la base

## Choix techniques
- **Moteur** : Phaser (JavaScript), jeu 2D jouable dans le navigateur.
- **Graphismes** : 2D simple (formes géométriques ou sprites simples au début).
- **Données séparées du code** : toutes les valeurs d'équilibrage (stats des ennemis, tourelles, bonus, durée du jour, difficulté des nuits…) dans des fichiers de configuration (JSON) à part, pour pouvoir les ajuster facilement et garder la porte ouverte à un éventuel portage vers Godot.
- **Tests** : déploiement automatique sur **GitHub Pages** à chaque modification fusionnée sur la branche principale, pour jouer directement depuis le téléphone via un lien.
- **Plus tard** : transformer en PWA (icône, plein écran, paysage verrouillé, hors ligne), puis éventuellement APK via Capacitor pour les versions importantes.
- **Performances** : penser dès le départ à réutiliser les objets (pool de balles / ennemis) plutôt que d'en créer sans arrêt.

## Méthode de travail
- Le code vit dans un dépôt GitHub. Codex cloud et Claude Code cloud peuvent travailler dessus, **mais jamais en même temps** : une tâche est terminée et fusionnée avant d'en lancer une autre.
- On avance **une petite version à la fois**, chacune jouable et testée sur le téléphone avant de passer à la suivante.
- Ne pas implémenter les éléments des versions suivantes en avance.

## Feuille de route
1. **V0.1 — Bouger et tirer** : héros, deux joysticks, tir, des Rampeurs qui arrivent. But : valider la prise en main.
2. **V0.2 — La base** : générateur à défendre, défaite si le générateur tombe ou si le héros meurt, compteur de nuits.
3. **V0.3 — Jour/nuit et ferraille** : épaves à détruire, ramassage automatique, compte à rebours du jour.
4. **V0.4 — Construire** : murs et tourelle Mitrailleuse à poser avec la ferraille.
5. **V0.5 — Les bonus** : choix 1 parmi 3 après chaque nuit, ajout du Coureur.
6. **V0.6 — Progression permanente** : sauvegarde et améliorations entre les parties.
7. Ensuite : Cracheur, Colosse, Canon, Tesla, événements surprises… un élément à la fois.
