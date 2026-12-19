# French

## Summary

```
Vos marque-pages en vignettes dans chaque nouvel onglet, avec captures, icônes ou images de votre choix, dossiers et thèmes. Je l’ai créé pour moi, car je voulais un Quick Dial plus rapide au démarrage. Aucune collecte de données.
```

## Description

```markdown
J’ai créé cette page de nouvel onglet pour moi et je m’en sers tous les jours. C’est une simple grille de vignettes, chacune menant à l’un de mes marque-pages.

Avant, j’avais [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) de MatMoul et j’en étais content. Mais plus j’ajoutais de vignettes, plus Firefox mettait de temps à démarrer. J’ai donc fini par en faire un fork et par revoir l’enregistrement des images. Dans mon profil, elles occupaient 10,5 Mo, contre environ 1,5 Mo aujourd’hui, et Firefox démarre plus vite. J’aurais pu en rester là, mais je me suis pris au jeu. Sont venus ensuite les thèmes, les icônes de sites et même une présentation façon bureau d’ordinateur.

**Fonctionnement**

Toutes les vignettes se trouvent dans un dossier de marque-pages ordinaire nommé « Quick Dial ». Chaque marque-page que vous y ajoutez devient une vignette, et chaque sous-dossier aussi. Firefox Sync les synchronise avec vos autres ordinateurs comme le reste de vos marque-pages. Seules les images restent sur l’ordinateur où elles ont été créées. Inutile de passer par le gestionnaire de marque-pages, car tout se fait sur la page, de l’ajout à la suppression des vignettes.

**Images**

Une vignette peut afficher une capture du site tel que vous le voyez, y compris lorsque vous êtes connecté à votre compte. Si vous n’aimez pas les captures, choisissez l’icône du site (s’il n’en a pas, une lettre la remplace). Trois jeux d’icônes sous licence libre sont également proposés et ne sont téléchargés qu’à votre demande. Vous pouvez aussi coller, glisser-déposer ou importer n’importe quelle image.

**Apparence**

Presque tout est personnalisable, du nombre de lignes et de colonnes à la forme des vignettes, en passant par les marges, les titres et l’arrière-plan. Vous pouvez aussi afficher les lignes de la grille, en permanence ou seulement quand vous déplacez une vignette. Pas envie de tout régler ? Prenez un thème prêt à l’emploi. Classique rappelle le Quick Dial d’origine, Anori et Crépuscule jouent sur l’effet de verre, et Prune convient bien à une grande grille où les sites sont regroupés. Avec Bureau, PC rétro et Rétro mono, la page ressemble à un bureau couvert d’icônes. Vos réglages peuvent être enregistrés comme nouveau thème ou exportés dans un fichier .json à partager.

**Vie privée**

Pas de compte à créer, pas de cloud, pas de publicité, pas de service de favicons externe. L’extension ne collecte et n’envoie aucune donnée, et vos paramètres comme vos images restent dans votre profil Firefox. Pour les retrouver sur un autre ordinateur, choisissez « Exporter une sauvegarde », qui réunit le tout dans un seul fichier. Si vous venez de Quick Dial, faites un clic droit sur la page et choisissez « Importer depuis Quick Dial… ». Vous retrouverez vos vignettes à l’identique.

**Bon à savoir**

Quick Dial NG devient aussi votre page d’accueil, pour que vos vignettes s’affichent dès l’ouverture de Firefox. Firefox vous demandera une seule fois votre accord. Vous pouvez changer de page d’accueil à tout moment dans Paramètres de Firefox › Accueil.

**Autorisations**

Voici à quoi sert chacune d’elles.

- Marque-pages. Ce sont eux qui forment les vignettes.
- Accès à tous les sites web. Nécessaire pour réaliser les captures et récupérer le titre et l’icône des sites. Les jeux d’icônes proviennent de la page GitHub du projet, et uniquement si vous les téléchargez.
- Onglets. Pour réaliser une capture, l’extension ouvre le site dans un onglet en arrière-plan, puis le referme. Le bouton de la barre d’outils ouvre lui aussi un onglet avec les vignettes ou les paramètres.
- Menus. Pour les menus contextuels de la page et du bouton de la barre d’outils.
- Stockage. Pour conserver les paramètres, les thèmes et les images.

L’extension nécessite Firefox 153 ou une version ultérieure, sur ordinateur uniquement. L’interface est traduite en 12 langues, dont l’ukrainien, le croate, l’allemand et le polonais. Elle s’affiche dans la langue de Firefox, mais vous pouvez en choisir une autre dans les paramètres.

Je développe cette extension seul et son code est ouvert (MPL 2.0). Si quelque chose ne marche pas ou vous manque, écrivez-moi sur [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Je lis tous les messages.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Façon bureau : icônes avec leur nom et dossiers sur votre fond d’écran, alignés le long des bords. |
| `dial-zones.png` | Une grande grille où les sites sont regroupés dans les coins. |
| `dial-categories.png` | Les sites par catégorie : vos préférés toujours à portée de clic, les autres dans des dossiers. |
| `dial-folder.png` | Un dossier ouvert. La vignette Retour permet de remonter d’un niveau. |
| `dial-anori.png` | Les vignettes habituelles avec le thème intégré Anori : effet de verre et titres sur les images. |
| `settings.png` | Paramètres › Thèmes : prévisualisez et appliquez un thème, ou enregistrez, exportez et importez les vôtres. Affichage clair ou sombre, comme Firefox. |
| `properties.png` | Propriétés du marque-page, avec un aperçu de la vignette. L’image peut venir de la page, de l’icône du site, d’un jeu d’icônes ou de vos fichiers. |
