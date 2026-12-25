# German

## Summary

```
Ihre Lesezeichen als Schnellwahl in jedem neuen Tab. Kacheln mit Vorschaubildern, Website-Symbolen oder eigenen Bildern, dazu Ordner, Themes und Ihr eigenes Hintergrundbild. Kein Konto, keine Werbung, keine Datensammlung.
```

## Description

```markdown
Neuer Tab auf, und Ihre Lieblingsseiten sind schon da, auf Kacheln, die Sie so anordnen, wie es Ihnen passt. Jede Kachel ist ein ganz normales Firefox-Lesezeichen, eine zweite Liste müssen Sie also nicht pflegen.

**Was Sie bekommen**

- Ein Raster mit so vielen Zeilen und Spalten, wie Sie möchten, und mit leeren Feldern, wo Sie Abstand brauchen
- Ein Bild auf jeder Kachel, ob Vorschaubild der Website (so, wie Sie sie sehen, auch angemeldet), Website-Symbol oder eigenes Bild
- Drei Symbolsätze mit freier Lizenz, die nur auf Wunsch heruntergeladen werden
- Ordner als Kacheln, auf Wunsch mit eigenen Zeilen und Spalten
- Sieben Themes und Ihr eigenes Hintergrundbild hinter den Kacheln
- Helle und dunkle Ansicht, passend zu Firefox
- Alles in einer Datei, als Sicherung oder für einen anderen Computer

**So funktioniert es**

Alle Kacheln liegen in einem ganz normalen Lesezeichenordner namens „Quick Dial“. Jedes Lesezeichen darin wird zu einer Kachel, jeder Unterordner ebenfalls. Firefox Sync überträgt sie wie alle anderen Lesezeichen auf Ihre übrigen Computer, nur die Bilder bleiben auf dem Gerät, auf dem sie erstellt wurden. Die Lesezeichenverwaltung brauchen Sie nicht, denn Kacheln lassen sich direkt auf der Seite hinzufügen, bearbeiten, verschieben und löschen.

**Aussehen**

Anpassen lässt sich fast alles, von der Zahl der Zeilen und Spalten über Kachelform, Abstände und Titel bis zum Hintergrund. Auf Wunsch sehen Sie auch Rasterlinien, entweder dauerhaft oder nur beim Verschieben einer Kachel. Keine Lust, lange an den Einstellungen zu feilen? Dann nehmen Sie ein fertiges Theme. „Klassisch“ erinnert an das ursprüngliche Quick Dial, „Anori“ und „Abenddämmerung“ setzen auf Glasoptik, und „Pflaume“ eignet sich für ein großes Raster mit gruppierten Websites. Mit „Desktop“, „Retro-PC“ und „Retro Mono“ sieht die Seite aus wie ein Desktop voller Symbole. Ihre eigene Gestaltung können Sie als Theme speichern oder als .json-Datei exportieren und weitergeben.

**Datenschutz**

Sie brauchen kein Konto, und es gibt weder Cloud noch Werbung noch externe Favicon-Dienste. Die Erweiterung sammelt und überträgt keine Daten, Einstellungen und Bilder bleiben in Ihrem Firefox-Profil. Für den Umzug auf einen anderen Rechner speichert „Sicherung exportieren“ alles in einer einzigen Datei. Wenn Sie von Quick Dial wechseln, klicken Sie mit der rechten Maustaste auf die Seite und wählen „Aus Quick Dial importieren…“. Ihre Kacheln werden unverändert übernommen.

**Wie es dazu kam**

Früher hatte ich [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) von MatMoul installiert und war damit zufrieden. Je mehr Kacheln dazukamen, desto länger brauchte Firefox allerdings zum Starten. Also habe ich einen Fork angelegt und die Bilder anders gespeichert. In meinem Profil belegen sie statt 10,5 MB nur noch rund 1,5 MB, und Firefox startet schneller. Dabei hätte ich es belassen können, aber dann kam eins zum anderen. Inzwischen gibt es Themes, Website-Symbole und sogar eine Ansicht im Stil eines Computer-Desktops.

**Gut zu wissen**

Quick Dial NG wird auch zur Startseite, damit Sie Ihre Kacheln gleich nach dem Start von Firefox sehen. Firefox fragt einmal nach, ob Sie damit einverstanden sind. Ändern können Sie das jederzeit unter Firefox-Einstellungen › Startseite.

**Berechtigungen**

Hier steht, wofür die einzelnen Berechtigungen gebraucht werden.

- Lesezeichen. Aus ihnen entstehen die Kacheln.
- Zugriff auf alle Websites. Damit werden Vorschaubilder aufgenommen sowie Titel und Symbole der Websites abgerufen. Symbolsätze kommen von der GitHub-Seite dieses Projekts, und zwar nur, wenn Sie einen herunterladen.
- Tabs. Für ein Vorschaubild wird die Website kurz in einem Hintergrund-Tab geöffnet. Auch die Schaltfläche in der Symbolleiste öffnet die Kacheln oder die Einstellungen in einem Tab.
- Menüs. Für die Einträge im Kontextmenü der Seite und der Symbolleisten-Schaltfläche.
- Speicher. Hier liegen Einstellungen, Themes und Bilder.

Voraussetzung ist Firefox 153 oder neuer auf dem Desktop. Die Oberfläche ist in 14 Sprachen verfügbar, darunter Ukrainisch, Kroatisch, Deutsch und Polnisch. Sie richtet sich nach der Sprache von Firefox, in den Einstellungen können Sie aber auch eine andere wählen.

Ich entwickle die Erweiterung allein, der Quellcode ist offen (MPL 2.0). Wenn etwas nicht funktioniert oder Ihnen etwas fehlt, schreiben Sie mir auf [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Ich lese jede Nachricht. Und wenn Ihnen die Erweiterung gefällt, hilft eine kurze Bewertung auf dieser Seite anderen, sie zu finden.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-dusk.png` | Ihre Lieblingsseiten in jedem neuen Tab, hier im mitgelieferten Theme Abenddämmerung mit Hintergrundbild. |
| `dial-desktop.png` | Im Stil eines Desktops: beschriftete Symbole und Ordner auf Ihrem Hintergrundbild, an den Rändern angeordnet. |
| `settings-themes.png` | Einstellungen › Themes: fertige Themes ansehen und anwenden oder eigene speichern, exportieren und importieren. Hell oder dunkel, passend zu Firefox. |
| `settings-tiles.png` | Einstellungen › Kacheln: Rahmen, Ecken, Glasoptik, Schatten und Hover-Effekte mit Live-Vorschau. |
| `dial-groups.png` | Mit leeren Feldern bleiben Ihre Websites in Gruppen sortiert, der Rest liegt in Ordnern. |
| `settings-grid.png` | Einstellungen › Raster: Zeilen und Spalten, Kachelform, Seitenrand und Linien zwischen den Feldern. |
| `properties-icons.png` | Lesezeicheneigenschaften mit Vorschau der Kachel. Als Bild eignen sich ein Vorschaubild der Seite, das Website-Symbol, ein Symbol aus einem Symbolsatz oder ein eigenes Bild. |
| `settings-page.png` | Einstellungen › Seite: Hintergrundbild, Akzentfarbe und Sprache. |
| `dial-retro-pc.png` | Das mitgelieferte Theme Retro-PC: ein Computer-Desktop der späten 90er in Ihrem neuen Tab. |
