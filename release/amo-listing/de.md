# German

## Summary

```
Ihre Lesezeichen als Kacheln in jedem neuen Tab, mit Vorschaubildern, Website-Symbolen oder eigenen Bildern, dazu Ordner und Themes. Für mich selbst entwickelt, weil Quick Dial schneller starten sollte. Sammelt keinerlei Daten.
```

## Description

```markdown
Diese Seite für neue Tabs habe ich für mich selbst entwickelt und nutze sie jeden Tag. Sie zeigt einfach ein Raster aus Kacheln, und hinter jeder steckt eines meiner Lesezeichen.

Früher hatte ich [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) von MatMoul installiert und war damit zufrieden. Je mehr Kacheln dazukamen, desto länger brauchte Firefox allerdings zum Starten. Also habe ich einen Fork angelegt und die Bilder anders gespeichert. In meinem Profil belegen sie statt 10,5 MB nur noch rund 1,5 MB, und Firefox startet schneller. Dabei hätte ich es belassen können, aber dann kam eins zum anderen. Inzwischen gibt es Themes, Website-Symbole und sogar eine Ansicht im Stil eines Computer-Desktops.

**So funktioniert es**

Alle Kacheln liegen in einem ganz normalen Lesezeichenordner namens „Quick Dial“. Jedes Lesezeichen darin wird zu einer Kachel, jeder Unterordner ebenfalls. Firefox Sync überträgt sie wie alle anderen Lesezeichen auf Ihre übrigen Computer, nur die Bilder bleiben auf dem Gerät, auf dem sie erstellt wurden. Die Lesezeichenverwaltung brauchen Sie nicht, denn Kacheln lassen sich direkt auf der Seite hinzufügen, bearbeiten, verschieben und löschen.

**Bilder**

Eine Kachel kann ein Vorschaubild der Website zeigen, und zwar genau so, wie Sie sie sehen, auch wenn Sie angemeldet sind. Wem das nicht gefällt, der nimmt das Symbol der Website. Fehlt es, erscheint stattdessen ein Buchstabe. Außerdem gibt es drei Symbolsätze mit freier Lizenz, die nur auf Wunsch heruntergeladen werden. Und natürlich können Sie auch jedes eigene Bild einfügen, per Drag-and-drop ablegen oder hochladen.

**Aussehen**

Anpassen lässt sich fast alles, von der Zahl der Zeilen und Spalten über Kachelform, Abstände und Titel bis zum Hintergrund. Auf Wunsch sehen Sie auch Rasterlinien, entweder dauerhaft oder nur beim Verschieben einer Kachel. Keine Lust, lange an den Einstellungen zu feilen? Dann nehmen Sie ein fertiges Theme. „Klassisch“ erinnert an das ursprüngliche Quick Dial, „Anori“ und „Abenddämmerung“ setzen auf Glasoptik, und „Pflaume“ eignet sich für ein großes Raster mit gruppierten Websites. Mit „Desktop“, „Retro-PC“ und „Retro Mono“ sieht die Seite aus wie ein Desktop voller Symbole. Ihre eigene Gestaltung können Sie als Theme speichern oder als .json-Datei exportieren und weitergeben.

**Datenschutz**

Sie brauchen kein Konto, und es gibt weder Cloud noch Werbung noch externe Favicon-Dienste. Die Erweiterung sammelt und überträgt keine Daten, Einstellungen und Bilder bleiben in Ihrem Firefox-Profil. Für den Umzug auf einen anderen Rechner speichert „Sicherung exportieren“ alles in einer einzigen Datei. Wenn Sie von Quick Dial wechseln, klicken Sie mit der rechten Maustaste auf die Seite und wählen „Aus Quick Dial importieren…“. Ihre Kacheln werden unverändert übernommen.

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

Ich entwickle die Erweiterung allein, der Quellcode ist offen (MPL 2.0). Wenn etwas nicht funktioniert oder Ihnen etwas fehlt, schreiben Sie mir auf [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Ich lese jede Nachricht.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Im Stil eines Desktops: beschriftete Symbole und Ordner auf Ihrem Hintergrundbild, an den Rändern angeordnet. |
| `dial-zones.png` | Ein großes Raster, in dem die Websites in Gruppen in den Ecken liegen. |
| `dial-categories.png` | Websites nach Kategorien: Favoriten immer griffbereit, der Rest in Ordnern. |
| `dial-folder.png` | Ein geöffneter Ordner. Die Kachel „Zurück“ führt eine Ebene nach oben. |
| `dial-anori.png` | Die gewohnten Kacheln im mitgelieferten Theme Anori: Glasoptik und Titel auf den Bildern. |
| `settings.png` | Einstellungen › Themes: fertige Themes ansehen und anwenden oder eigene speichern, exportieren und importieren. Hell oder dunkel, passend zu Firefox. |
| `properties.png` | Lesezeicheneigenschaften mit Vorschau der Kachel. Als Bild eignen sich ein Vorschaubild der Seite, das Website-Symbol, ein Symbol aus einem Symbolsatz oder ein eigenes Bild. |
