# French

## Summary

```
Un accès rapide pour le nouvel onglet, fait de vos propres marque-pages. Captures, icônes de sites ou vos images, dossiers, thèmes. Je l’ai fait pour moi, car je voulais que Quick Dial démarre plus vite. Aucune donnée n’est collectée.
```

## Description

```markdown
C’est la page de nouvel onglet que j’utilise tous les jours. Une grille de vignettes, rien de plus, et chaque vignette est un de mes marque-pages.

Avant, j’utilisais [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) de MatMoul, et je l’aimais bien. Puis les vignettes se sont accumulées et Firefox s’est mis à démarrer plus lentement. Il ne m’en a pas fallu plus pour en faire un fork et revoir la façon dont les images sont enregistrées. Sur mon profil, 10,5 Mo d’images sont passés à environ 1,5 Mo, et Firefox démarre plus vite. J’aurais dû m’arrêter là. Je ne l’ai pas fait, alors il y a maintenant des thèmes, des icônes de sites et un accès rapide capable de se faire passer pour un bureau d’ordinateur.

**Comment ça marche**

Il y a un dossier de marque-pages appelé « Quick Dial ». Tout ce que vous y mettez devient une vignette. Un sous-dossier devient une vignette de dossier. Ce sont des marque-pages ordinaires, donc Firefox Sync les emporte tout seul sur vos autres ordinateurs (seules les images restent là où elles ont été faites). Et oui, vous pouvez ajouter, modifier, déplacer et supprimer des vignettes directement sur la page, sans ouvrir le gestionnaire de marque-pages.

**Images**

Une vignette peut montrer une capture du site tel que vous le voyez, même connecté à votre compte. Vous n’aimez pas les captures ? Prenez l’icône du site. Un site sans icône reçoit une lettre. Il y a aussi trois jeux d’icônes libres, téléchargés seulement si vous le demandez. Ou collez, déposez ou importez n’importe quelle image à vous.

**Apparence**

Presque tout peut être changé. Lignes et colonnes, forme des vignettes, marges, titres, arrière-plan. Les lignes de la grille aussi, si vous voulez voir les cases, tout le temps ou seulement pendant que vous déplacez une vignette. Si ça ressemble à du travail, choisissez un thème et c’est réglé. Classique ressemble au Quick Dial d’origine. Anori et Crépuscule ont des vignettes de verre. Prune est fait pour une grande grille avec des sites en groupes. Bureau, PC rétro et Rétro mono transforment l’accès rapide en bureau avec des icônes. Vous avez trouvé un style qui vous plaît ? Enregistrez-le comme votre propre thème, ou exportez-le dans un fichier .json et donnez-le à quelqu’un.

**Ce qu’il n’y a pas**

Pas de compte. Pas de cloud. Pas de publicité, pas de service de favicons. Rien n’est collecté et rien n’est envoyé nulle part, vos paramètres et vos images restent dans votre profil Firefox. S’il vous les faut sur un autre PC, « Exporter une sauvegarde » met tout dans un seul fichier. Vous venez de Quick Dial ? Faites un clic droit sur la page, choisissez « Importer depuis Quick Dial… », et vos vignettes arrivent telles qu’elles étaient.

**Une chose à savoir**

Quick Dial NG devient aussi la page d’accueil, pour que vous voyiez vos vignettes dès le démarrage de Firefox. Firefox vous demandera une fois si cela vous convient. Vous changez d’avis plus tard ? Paramètres de Firefox › Accueil.

**Permissions**

Il en demande quelques-unes, et voici à quoi sert chacune.

- Marque-pages. Les vignettes sont des marque-pages.
- Accès à tous les sites web. Il le faut pour prendre l’image d’un site, lire son titre et récupérer son icône. Les jeux d’icônes viennent des versions publiées de ce projet sur GitHub, et seulement quand vous en téléchargez un.
- Onglets. Une capture ouvre le site dans un onglet en arrière-plan, puis le referme. Le bouton de la barre d’outils ouvre aussi l’accès rapide ou les paramètres.
- Menus. Les menus du clic droit sur la page et sur le bouton de la barre d’outils.
- Stockage. Les paramètres, les thèmes et les images doivent bien vivre quelque part.

Fonctionne avec Firefox 140 ou plus récent, sur ordinateur uniquement. Il parle 12 langues, dont l’ukrainien, le croate, l’allemand et le polonais, et suit la langue de Firefox, sauf si vous en choisissez une autre dans les paramètres.

Je fais ça tout seul. Le code est ouvert (MPL 2.0). Si quelque chose est cassé ou manque, dites-le-moi sur [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Je lis tout.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | L’accès rapide comme un bureau : des icônes avec leur nom sur votre fond d’écran, en colonnes sur les bords, avec des dossiers. |
| `dial-zones.png` | Une grande grille avec vos sites groupés dans les coins et de l’espace entre les groupes. |
| `dial-categories.png` | Trié par catégories : dans chaque groupe, les favoris sont des vignettes et le reste est dans des dossiers. |
| `dial-folder.png` | Un dossier ouvert, avec la vignette Retour. |
| `dial-anori.png` | L’accès rapide habituel avec le thème intégré Anori : vignettes de verre et titres sur les images. |
| `settings.png` | Paramètres › Thèmes : prévisualisez un thème, appliquez-le, ou enregistrez, exportez et importez le vôtre. Les paramètres suivent le mode clair ou sombre de Firefox. |
| `properties.png` | Propriétés du marque-page : la vignette telle qu’elle apparaît, avec l’image de la page, l’icône du site, une icône d’un jeu ou votre propre image. |
