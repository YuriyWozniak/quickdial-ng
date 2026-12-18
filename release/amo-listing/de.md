# German

## Summary

```
Schnellwahl für den neuen Tab, aus Ihren eigenen Lesezeichen. Bildschirmfotos, Website-Symbole oder eigene Bilder, Ordner, Themes. Ich habe sie für mich gebaut, weil Quick Dial schneller starten sollte. Es werden keine Daten gesammelt.
```

## Description

```markdown
Das ist die Seite für neue Tabs, die ich jeden Tag benutze. Ein Raster aus Kacheln, mehr nicht, und jede Kachel ist eines meiner Lesezeichen.

Vorher hatte ich [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) von MatMoul, und ich mochte es. Dann wurden es immer mehr Kacheln, und Firefox startete langsamer. Das reichte mir, um einen Fork zu machen und die Speicherung der Bilder umzubauen. In meinem eigenen Profil wurden aus 10,5 MB Bildern etwa 1,5 MB, und Firefox startet schneller. Da hätte ich aufhören sollen. Habe ich nicht, und so gibt es jetzt Themes, Website-Symbole und eine Schnellwahl, die so tun kann, als wäre sie ein Computer-Desktop.

**So funktioniert es**

Es gibt einen Lesezeichenordner namens „Quick Dial“. Was Sie dort ablegen, erscheint als Kachel. Ein Unterordner wird zur Ordnerkachel. Es sind ganz normale Lesezeichen, deshalb bringt Firefox Sync sie von selbst auf Ihre anderen Computer (nur die Bilder bleiben dort, wo sie entstanden sind). Und ja, Sie können Kacheln direkt auf der Seite hinzufügen, bearbeiten, verschieben und löschen, die Lesezeichenverwaltung brauchen Sie dafür nicht.

**Bilder**

Eine Kachel kann ein Bildschirmfoto der Website zeigen, so wie Sie sie sehen, auch angemeldet. Sie mögen keine Bildschirmfotos? Nehmen Sie das Symbol der Website. Hat sie keines, gibt es einen Buchstaben. Dazu kommen drei freie Symbolsätze, die nur heruntergeladen werden, wenn Sie das möchten. Oder Sie fügen einfach ein beliebiges eigenes Bild ein, ziehen es auf die Kachel oder laden es hoch.

**Aussehen**

Fast alles lässt sich ändern. Zeilen und Spalten, Kachelform, Abstände, Titel, der Hintergrund. Auch Rasterlinien, wenn Sie die Zellen sehen möchten, immer oder nur beim Ziehen einer Kachel. Klingt das nach Arbeit, wählen Sie ein Theme und fertig. „Klassisch“ sieht aus wie das ursprüngliche Quick Dial. „Anori“ und „Abenddämmerung“ haben Kacheln aus Glas. „Pflaume“ ist für ein großes Raster mit Websites in Gruppen. „Desktop“, „Retro-PC“ und „Retro Mono“ machen aus der Schnellwahl einen Desktop mit Symbolen. Ein Aussehen gefunden, das Ihnen gefällt? Speichern Sie es als eigenes Theme, oder exportieren Sie es in eine .json-Datei und geben Sie es jemandem.

**Was es nicht gibt**

Kein Konto. Keine Cloud. Keine Werbung, keine Favicon-Dienste. Nichts wird gesammelt und nichts wird irgendwohin gesendet, Ihre Einstellungen und Bilder bleiben in Ihrem Firefox-Profil. Brauchen Sie sie auf einem anderen PC, packt „Sicherung exportieren“ alles in eine Datei. Sie kommen von Quick Dial? Klicken Sie mit der rechten Maustaste auf die Seite, wählen Sie „Aus Quick Dial importieren…“, und Ihre Kacheln kommen so an, wie sie waren.

**Gut zu wissen**

Quick Dial NG macht sich auch zur Startseite, damit Sie die Kacheln gleich beim Start von Firefox sehen. Firefox fragt Sie einmal, ob das in Ordnung ist. Später anders überlegt? Firefox-Einstellungen › Startseite.

**Berechtigungen**

Es sind ein paar, und hier steht, wofür jede gebraucht wird.

- Lesezeichen. Die Kacheln sind Lesezeichen.
- Zugriff auf alle Websites. Nötig, um das Bild einer Website aufzunehmen, ihren Titel zu lesen und ihr Symbol zu holen. Symbolsätze kommen aus den GitHub-Releases dieses Projekts, und nur, wenn Sie einen herunterladen.
- Tabs. Für eine Aufnahme wird die Website in einem Hintergrund-Tab geöffnet, der danach wieder geschlossen wird. Auch die Symbolleisten-Schaltfläche öffnet die Schnellwahl oder die Einstellungen.
- Menüs. Die Kontextmenüs auf der Seite und auf der Symbolleisten-Schaltfläche.
- Speicher. Einstellungen, Themes und Bilder müssen irgendwo wohnen.

Läuft in Firefox 140 oder neuer, nur auf dem Desktop. Es spricht 12 Sprachen, darunter Ukrainisch, Kroatisch, Deutsch und Polnisch, und richtet sich nach der Sprache von Firefox, solange Sie in den Einstellungen keine andere wählen.

Ich mache das allein. Der Quellcode ist offen (MPL 2.0). Wenn etwas kaputt ist oder fehlt, sagen Sie es mir auf [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Ich lese alles.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Die Schnellwahl als Desktop: Symbole mit Namen auf Ihrem Hintergrundbild, in Spalten an den Rändern, mit Ordnern. |
| `dial-zones.png` | Ein großes Raster mit Websites in Gruppen in den Ecken und Platz zwischen den Gruppen. |
| `dial-categories.png` | Nach Kategorien sortiert: In jeder Gruppe liegen die Favoriten als Kacheln, der Rest in Ordnern. |
| `dial-folder.png` | Ein geöffneter Ordner mit der Kachel „Zurück“. |
| `dial-anori.png` | Die gewohnte Schnellwahl im mitgelieferten Theme Anori: Kacheln aus Glas und Titel über den Bildern. |
| `settings.png` | Einstellungen › Themes: ein Theme ansehen, anwenden oder ein eigenes speichern, exportieren und importieren. Die Einstellungen folgen dem hellen oder dunklen Modus von Firefox. |
| `properties.png` | Lesezeicheneigenschaften: die Kachel wie auf der Schnellwahl, mit dem Bild der Seite, dem Website-Symbol, einem Symbol aus einem Symbolsatz oder Ihrem eigenen Bild. |
