# French

## Summary

```
Vos marque-pages en accès rapide dans chaque nouvel onglet. Des vignettes avec captures, icônes de sites ou vos propres images, des dossiers, des thèmes et votre fond d’écran. Sans compte, sans publicité, sans collecte de données.
```

## Description

```markdown
Ouvrez un nouvel onglet et vos sites préférés sont là, sur des vignettes que vous disposez comme vous voulez. Chaque vignette est un simple marque-page de Firefox, vous n’avez donc pas d’autre liste à tenir à jour.

**Ce que vous obtenez**

- Une grille avec autant de lignes et de colonnes que vous voulez, et des cases vides là où vous voulez de l’espace
- Une image sur chaque vignette, que ce soit une capture du site tel que vous le voyez (même connecté à votre compte), son icône ou une image à vous
- Trois jeux d’icônes sous licence libre, téléchargés uniquement à votre demande
- Des dossiers sur la page, avec leurs propres lignes et colonnes si vous le souhaitez
- Sept thèmes, et votre fond d’écran derrière les vignettes
- Un affichage clair ou sombre, comme Firefox
- Toute votre configuration dans un seul fichier, pour une sauvegarde ou un autre ordinateur

**Fonctionnement**

Toutes les vignettes se trouvent dans un dossier de marque-pages ordinaire nommé « Quick Dial ». Chaque marque-page que vous y ajoutez devient une vignette, et chaque sous-dossier aussi. Firefox Sync les synchronise avec vos autres ordinateurs comme le reste de vos marque-pages. Seules les images restent sur l’ordinateur où elles ont été créées. Inutile de passer par le gestionnaire de marque-pages, car tout se fait sur la page, de l’ajout à la suppression des vignettes.

**Apparence**

Presque tout est personnalisable, du nombre de lignes et de colonnes à la forme des vignettes, en passant par les marges, les titres et l’arrière-plan. Vous pouvez aussi afficher les lignes de la grille, en permanence ou seulement quand vous déplacez une vignette. Pas envie de tout régler ? Prenez un thème prêt à l’emploi. Classique rappelle le Quick Dial d’origine, Anori et Crépuscule jouent sur l’effet de verre, et Prune convient bien à une grande grille où les sites sont regroupés. Avec Bureau, PC rétro et Rétro mono, la page ressemble à un bureau couvert d’icônes. Vos réglages peuvent être enregistrés comme nouveau thème ou exportés dans un fichier .json à partager.

**Vie privée**

Pas de compte à créer, pas de cloud, pas de publicité, pas de service de favicons externe. L’extension ne collecte et n’envoie aucune donnée, et vos paramètres comme vos images restent dans votre profil Firefox. Pour les retrouver sur un autre ordinateur, choisissez « Exporter une sauvegarde », qui réunit le tout dans un seul fichier. Si vous venez de Quick Dial, faites un clic droit sur la page et choisissez « Importer depuis Quick Dial… ». Vous retrouverez vos vignettes à l’identique.

**Pourquoi je l’ai créée**

Avant, j’avais [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) de MatMoul et j’en étais content. Mais plus j’ajoutais de vignettes, plus Firefox mettait de temps à démarrer. J’ai donc fini par en faire un fork et par revoir l’enregistrement des images. Dans mon profil, elles occupaient 10,5 Mo, contre environ 1,5 Mo aujourd’hui, et Firefox démarre plus vite. J’aurais pu en rester là, mais je me suis pris au jeu. Sont venus ensuite les thèmes, les icônes de sites et même une présentation façon bureau d’ordinateur.

**Bon à savoir**

Quick Dial NG devient aussi votre page d’accueil, pour que vos vignettes s’affichent dès l’ouverture de Firefox. Firefox vous demandera une seule fois votre accord. Vous pouvez changer de page d’accueil à tout moment dans Paramètres de Firefox › Accueil.

**Autorisations**

Voici à quoi sert chacune d’elles.

- Marque-pages. Ce sont eux qui forment les vignettes.
- Accès à tous les sites web. Nécessaire pour réaliser les captures et récupérer le titre et l’icône des sites. Les jeux d’icônes proviennent de la page GitHub du projet, et uniquement si vous les téléchargez.
- Onglets. Pour réaliser une capture, l’extension ouvre le site dans un onglet en arrière-plan, puis le referme. Le bouton de la barre d’outils ouvre lui aussi un onglet avec les vignettes ou les paramètres.
- Menus. Pour les menus contextuels de la page et du bouton de la barre d’outils.
- Stockage. Pour conserver les paramètres, les thèmes et les images.

L’extension nécessite Firefox 153 ou une version ultérieure, sur ordinateur uniquement. L’interface est traduite en 14 langues, dont l’ukrainien, le croate, l’allemand et le polonais. Elle s’affiche dans la langue de Firefox, mais vous pouvez en choisir une autre dans les paramètres.

Je développe cette extension seul et son code est ouvert (MPL 2.0). Si quelque chose ne marche pas ou vous manque, écrivez-moi sur [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Je lis tous les messages. Et si elle vous plaît, un petit avis sur cette page aide d’autres personnes à la trouver.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-dusk.png` | Vos sites préférés dans chaque nouvel onglet, ici avec le thème intégré Crépuscule et un fond d’écran. |
| `dial-desktop.png` | Façon bureau : icônes avec leur nom et dossiers sur votre fond d’écran, alignés le long des bords. |
| `settings-themes.png` | Paramètres › Thèmes : prévisualisez et appliquez un thème, ou enregistrez, exportez et importez les vôtres. Affichage clair ou sombre, comme Firefox. |
| `settings-tiles.png` | Paramètres › Vignettes : bordures, coins, effet de verre, ombre et effets au survol, avec un aperçu en direct. |
| `dial-groups.png` | Laissez des cases vides pour garder vos sites en groupes, avec des dossiers pour le reste. |
| `settings-grid.png` | Paramètres › Grille : lignes et colonnes, forme des vignettes, marge de la page et lignes entre les cases. |
| `properties-icons.png` | Propriétés du marque-page, avec un aperçu de la vignette. L’image peut venir de la page, de l’icône du site, d’un jeu d’icônes ou de vos fichiers. |
| `settings-page.png` | Paramètres › Page : votre image d’arrière-plan, la couleur d’accentuation et la langue. |
| `dial-retro-pc.png` | Le thème intégré PC rétro : un bureau d’ordinateur de la fin des années 90 dans votre nouvel onglet. |
