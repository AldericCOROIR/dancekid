# DanceKid 🪩

Jeu Android expérimental en français pour trois personnes devant une seule caméra. Le téléphone fait tourner le jeu en paysage. Utilisez le partage d’écran du téléphone pour afficher la partie sur la TV.

![Rendu du jeu](DanceKid-v2.png)

## Jouer

1. Autorisez la caméra et choisissez un morceau. Touchez sa pochette pour l’écouter. « Ma musique » ouvre un fichier audio local autorisé. Indiquez son tempo ou tapez plusieurs pulsations. Les chorégraphies locales commencent au début du fichier, sans analyse automatique des introductions.
2. Posez le téléphone près du téléviseur et choisissez la caméra dirigée vers la pièce. Évitez les contre-jours, les ombres mobiles et les fonds animés. Sortez tous les trois du champ pendant les cinq secondes de calibrage. Ne bougez plus le téléphone.
3. Revenez dans les zones turquoise, rose et jaune. Vérifiez le détourage de chacun, pieds et mains compris. Laissez de la place entre vous. Si la lumière change, recommencez le calibrage.
4. Appuyez sur « Danser ! ». Reproduisez le mouvement à l’écran en miroir. Les silhouettes arrivent par la droite. Le cercle doré indique la pose en cours. Les trois mascottes enchaînent 13 poses sur trois chorégraphies, une par piste. Le retard TV, réglable par pas de 50 ms, décale la fenêtre du score. Le mode libre fonctionne sans caméra et sans points.

## Fonctionnement et limites

Le moteur compare les pixels au fond vide sur une image de 192 × 108. Il isole la plus grande forme connexe dans chaque tiers, recadre sa silhouette, puis la compare aux treize gabarits par coefficient de Dice. Pendant deux temps, la meilleure correspondance de chaque zone contribue au score commun à hauteur de 0, 40, 70 ou 100 points. Le jeu ne conserve aucun total individuel. Les réussites consécutives ajoutent jusqu’à 50 points de bonus. Un seul geste reconnu suffit à déclencher des confettis. Les étoiles récompensent la progression de l’équipe, avec un objectif proportionnel à la durée du morceau. Une pose tenue peut rapporter des points quand elle correspond à la consigne. Les joueurs doivent rester dans leur zone. Le suivi ne distingue pas les articulations et peut confondre deux poses, des vêtements, un meuble déplacé ou une ombre. Seuls des essais synthétiques ont été réalisés. La caméra, le sélecteur de fichiers, la latence et l’installation restent à tester sur appareil.

Le traitement est local. Aucune permission Internet ou micro. Les images ne sont pas sauvegardées. L’aperçu apparaît sur l’écran partagé pendant le cadrage.

## Musique

Trois instrumentaux originaux générés pour ce prototype avec Sound, sans extrait commercial intentionnel. Soleil funk (112 BPM), Minuit club (120 BPM) et Turbo étoile (128 BPM). Les fichiers personnels sélectionnés restent sur le téléphone.

## Construire

Avec le JDK 17, Android SDK 35, build-tools 35.0.0, zip et ANDROID_HOME configuré, exécuter `bash sdk-build.sh`. Le script compile Main.java, utilise AndroidManifest.xml et produit build/DanceKid.apk avec une clé de test locale. Android 7 ou ultérieur et WebView récent recommandés.

Pour empaqueter sans SDK, installer Python 3 et cryptography, puis lancer `python3 build.py`. Ce constructeur génère directement le manifeste binaire et le DEX d’une enveloppe WebView minimale indépendante de Main.java, puis signe DanceKid.apk en v2. Les deux variantes utilisent les mêmes fichiers assets. Ne jamais publier les clés privées. Les signatures des builds indépendants diffèrent, désinstaller la version précédente si nécessaire.

Pour tester le moteur sous Node avec @napi-rs/canvas installé, lancer `node check.cjs`. Le test vérifie les poses simulées, la séparation des zones, la pause et la fin de partie. Il vérifie aussi le score collectif et génère DanceKid-v2.png. La capture utilise des réussites simulées.

## 2.1 — démarrage du jeu

La page planifie sa première image dès le chargement. L’aperçu caméra, le calibrage et la scène utilisent ensuite la même boucle. La fin de la musique déclenche les résultats.

Avec @napi-rs/canvas installé, lancer `node startup.cjs` pour tester le démarrage sans appel manuel au rendu. Pour tester les fichiers embarqués, lancer `python3 browser_test.py DanceKid.apk` avec Chrome et Playwright installés. Ces essais utilisent une caméra simulée et ne mesurent pas la précision du détourage en conditions réelles.
