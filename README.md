# DanceKid 🪩

Jeu Android en français pour un à trois enfants devant une seule caméra : danse, ou kata de combat où les joueurs filmés deviennent des gardiens d’énergie. Le téléphone fait tourner le jeu en paysage, le partage d’écran l’affiche sur la TV.

![Les trois décors de danse](DanceKid-v3.jpg)



## Jouer

1. Choisissez un morceau. « Ma musique » ouvre un fichier audio du téléphone : indiquez son tempo ou tapez le rythme.
2. Posez le téléphone près de la TV, caméra vers la pièce, puis « Danser ! ». La première fois, sortez tous du cadre pendant les cinq secondes de calibrage.
3. Un enfant par couleur : turquoise à gauche, rose au centre, jaune à droite. Reproduisez en miroir les gestes des danseurs. Le pictogramme qui arrive sur la barre blanche, au milieu de l’écran, est la pose à atteindre.

Le calibrage reste valable pour les chansons suivantes. « Recalibrer » le refait, à l’accueil ou pendant une pause. Si le téléphone ou la lumière a changé en cours de partie, le jeu se met en pause et le propose. « Retard TV » décale la fenêtre du score par pas de 50 ms si l’image arrive en retard sur la TV. « Sans caméra » lance la danse sans points.

## Kata de combat

Le choix se fait en haut des titres. Après le calibrage, les joueurs sont détourés et placés dans un canyon de dessin animé, agrandis à la taille des héros. En 80 secondes : gardes, coups, trois éveils (cheveux noirs puis dorés à 16 s, éclairs bleus à 32 s, intensification à 44 s), une vague d’énergie, puis une étoile commune lancée sur le météore. À gauche, le coach 3D en kimono orange montre le Kaméhaméha. Dès 46 s, fléchissez les genoux et réunissez les mains en coupe près de la hanche. À 52 s, projetez les deux paumes vers l’avant et maintenez la position jusqu’à la fin du rayon. Le filtre adapte aux joueurs le kimono orange, le col, la ceinture bleue et les coiffures des références fournies. Le pantalon est recoloré dans la silhouette. La position des mèches est estimée à partir du contour de la tête, sans reconnaissance faciale. Les mains levées et les silhouettes qui se croisent peuvent perturber le suivi.

Les points récompensent la participation : 40 pour être là, 70 pour bouger, 100 pour une posture proche. La vidéo gardée est celle du spectacle complet, effets compris. Sans caméra, les danseurs 3D jouent les gardiens. Le détourage dépend du calibrage : une pièce éclairée, un téléphone fixe et des vêtements différents du mur donnent les meilleurs contours. Le mode contient des éclairs et quelques flashs espacés.

## Points de la danse

Toutes les 66 ms environ, la caméra est comparée au fond vide sur une image de 192 × 108. La silhouette de chaque tiers est comparée aux poses de la chorégraphie. La pose attendue doit être l’une des mieux reconnues, ressembler plus à la silhouette qu’une personne debout sans bouger, et l’enfant doit avoir bougé. OK vaut 40 points, SUPER 70, PARFAIT 100, plus un bonus de série. Le score est commun, l’objectif des étoiles dépend du nombre de joueurs.

Limites : le jeu voit une silhouette, pas les articulations. Une ombre, un meuble déplacé ou un enfant qui sort de sa zone peuvent fausser une pose. Les seuils ont été réglés sur des silhouettes simulées, pas encore sur de vrais enfants.

## Vie privée

Aucune permission micro. Internet sert uniquement aux mises à jour : `Updater.java` lit GitHub Releases et télécharge l’APK, la page qui voit la caméra n’a pas accès au réseau. Les images sont traitées sur le téléphone. Avec « Filmer : oui », la vidéo de la danse reste en mémoire jusqu’à la fin de la partie. Elle n’est écrite dans Films/DanceKid que si vous touchez « Garder la vidéo ».

## Code

| Fichier | Rôle |
| --- | --- |
| `assets/game.js` | chansons, écrans, horloge, score d’équipe, mise en scène |
| `assets/dancers.js` | squelette, cinématique inverse, mouvements et chorégraphies, pictogrammes |
| `assets/stage.js` | rendu WebGL2, tenues, décors, effets |
| `assets/kata.js` | kata : déroulé, repères du corps, tenues, pouvoirs |
| `assets/camera.js` | caméra, calibrage, silhouettes, notation, enregistrement |
| `tools/characters.py` | modèles 3D des danseurs, produit `assets/dancers-data.js` (Python et numpy) |
| `tools/coach.py` | modèle articulé du coach du Kata, produit `assets/coach-data.js` avec Python et numpy |
| `tools/kata_music.py` | musique du kata, calée sur le déroulé (numpy et ffmpeg) |
| `Updater.java`, `assets/update.js` | mise à jour depuis GitHub Releases, bouton du menu |
| `Main.java` | enveloppe Android : autorisations, choix de fichier, galerie, partage |

Un nouveau mouvement s’ajoute dans `MOVES` ou `KATA`, une chorégraphie dans `ROUTINES`, une étape du combat dans `SCRIPT` : les danseurs, les pictogrammes et la notation en découlent. Le rendu baisse sa résolution tout seul si le téléphone ne tient pas la cadence.

## Construire et publier

Avec JDK 17, Android SDK 35 et build-tools 35.0.0 : `bash sdk-build.sh`, puis `python3 browser_test.py build/DanceKid.apk` pour jouer une partie complète dans Chrome avec une caméra simulée. Android 7 et WebView avec WebGL 2 requis.

Pour publier : changer la version dans `AndroidManifest.xml`, rédiger `RELEASE.md`, pousser une branche `release/X.Y`. GitHub Actions construit, teste et publie l’APK. La Release contient aussi `latest.json`, lu par le bouton de mise à jour du menu.

Par défaut, chaque construction crée sa propre clé de signature : le bouton télécharge alors la nouvelle version, à installer après avoir désinstallé l’ancienne. Avec un secret GitHub facultatif `SIGNING_KEY` (fichier PKCS12 en base64, empreinte publique dans `signing-cert.sha256`), toutes les versions portent la même clé et le bouton les installe par-dessus.

## Crédits

Musiques instrumentales originales : Soleil funk (112 BPM), Minuit club (120 BPM), Turbo étoile (128 BPM), Les gardiens de l’aube (120 BPM). Police Montserrat, licence SIL OFL.
