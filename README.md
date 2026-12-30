# DanceKid 🪩

Jeu de danse Android en français pour un à trois enfants devant une seule caméra. Le téléphone fait tourner le jeu en paysage, le partage d’écran l’affiche sur la TV.

![Les trois décors](DanceKid-v3.jpg)

## Jouer

1. Choisissez un morceau. « Ma musique » ouvre un fichier audio du téléphone : indiquez son tempo ou tapez le rythme.
2. Posez le téléphone près de la TV, caméra vers la pièce, puis « Danser ! ». La première fois, sortez tous du cadre pendant les cinq secondes de calibrage.
3. Un enfant par couleur : turquoise à gauche, rose au centre, jaune à droite. Reproduisez en miroir les gestes des danseurs. Le pictogramme qui arrive sur la barre blanche est la pose à atteindre.

Le calibrage reste valable pour les chansons suivantes. « Recalibrer » le refait, par exemple si le téléphone ou un meuble a bougé. « Retard TV » décale la fenêtre du score par pas de 50 ms si l’image arrive en retard sur la TV. « Sans caméra » lance la danse sans points.

## Points

Toutes les 66 ms environ, la caméra est comparée au fond vide sur une image de 192 × 108. La silhouette la plus grande de chaque tiers est comparée aux poses de la chorégraphie. La pose attendue doit être l’une des mieux reconnues, ressembler plus à la silhouette qu’une personne debout sans bouger, et l’enfant doit avoir bougé. OK vaut 40 points, SUPER 70, PARFAIT 100, plus un bonus de série. Le score est commun, l’objectif des étoiles dépend du nombre de joueurs.

Limites : le jeu voit une silhouette, pas les articulations. Une ombre, un meuble déplacé ou un enfant qui sort de sa zone peuvent fausser une pose. Les seuils ont été réglés sur des silhouettes simulées, pas encore sur de vrais enfants.

## Vie privée

Aucune permission Internet ni micro. Les images sont traitées sur le téléphone. Avec « Filmer : oui », la vidéo de la danse reste en mémoire jusqu’à la fin de la partie. Elle n’est écrite dans Films/DanceKid que si vous touchez « Garder la vidéo ».

## Code

| Fichier | Rôle |
| --- | --- |
| `assets/game.js` | chansons, écrans, horloge, score d’équipe, mise en scène |
| `assets/dancers.js` | squelette, cinématique inverse, mouvements et chorégraphies, pictogrammes |
| `assets/stage.js` | rendu WebGL2, tenues, décors, effets |
| `assets/camera.js` | caméra, calibrage, silhouettes, notation, enregistrement |
| `tools/characters.py` | modèles 3D des danseurs, produit `assets/dancers-data.js` (Python et numpy) |
| `Main.java` | enveloppe Android : autorisations, choix de fichier, galerie, partage |

Un nouveau mouvement s’ajoute dans `MOVES`, une chorégraphie dans `ROUTINES` : les danseurs, les pictogrammes et la notation en découlent. Le rendu baisse sa résolution tout seul si le téléphone ne tient pas la cadence.

## Construire et publier

Avec JDK 17, Android SDK 35 et build-tools 35.0.0 : `bash sdk-build.sh`, puis `python3 browser_test.py build/DanceKid.apk` pour jouer une partie complète dans Chrome avec une caméra simulée. Android 7 et WebView avec WebGL 2 requis.

Pour publier : changer la version dans `AndroidManifest.xml`, rédiger `RELEASE.md`, pousser un tag `vX.Y`. GitHub Actions construit, teste et publie l’APK. Chaque construction crée sa propre clé de signature : désinstallez l’ancienne version avant d’installer la nouvelle.

## Crédits

Musiques instrumentales originales : Soleil funk (112 BPM), Minuit club (120 BPM), Turbo étoile (128 BPM). Police Montserrat, licence SIL OFL.
