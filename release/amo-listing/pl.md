# Polish

## Summary

```
Szybkie wybieranie na nowej karcie, złożone z twoich własnych zakładek. Zrzuty stron, ikony witryn lub własne obrazy, foldery, motywy. Zrobiłem je dla siebie, bo chciałem, żeby Quick Dial uruchamiał się szybciej. Nic nie jest zbierane.
```

## Description

```markdown
To strona nowej karty, której używam codziennie. Siatka kafelków, nic więcej, a każdy kafelek to jedna z moich zakładek.

Wcześniej używałem [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) autorstwa MatMoula i lubiłem go. Potem kafelków przybyło i Firefox zaczął uruchamiać się wolniej. To wystarczyło, żebym zrobił fork i przerobił sposób zapisywania obrazów. W moim profilu 10,5 MB obrazów zmalało do około 1,5 MB, a Firefox uruchamia się szybciej. Trzeba było na tym skończyć. Nie skończyłem, więc teraz są motywy, ikony witryn i szybkie wybieranie, które potrafi udawać pulpit komputera.

**Jak to działa**

Jest jeden folder zakładek o nazwie „Quick Dial”. Cokolwiek do niego włożysz, pojawia się jako kafelek. Podfolder staje się kafelkiem folderu. To zwykłe zakładki, więc Firefox Sync sam przenosi je na twoje pozostałe komputery (tylko obrazy zostają tam, gdzie powstały). I tak, kafelki można dodawać, edytować, przeciągać i usuwać od razu na stronie, bez otwierania menedżera zakładek.

**Obrazy**

Kafelek może pokazywać zrzut witryny takiej, jaką widzisz, także po zalogowaniu. Nie lubisz zrzutów? Weź ikonę samej witryny. Witryna bez ikony dostaje literę. Są też trzy otwarte zestawy ikon, pobierane tylko wtedy, gdy o to poprosisz. Albo po prostu wklej, upuść lub wgraj dowolny własny obraz.

**Wygląd**

Zmienić można prawie wszystko. Wiersze i kolumny, kształt kafelków, marginesy, tytuły, tło. Linie siatki też, jeśli chcesz widzieć komórki, stale albo tylko podczas przeciągania kafelka. Jeśli to brzmi jak praca, wybierz motyw i gotowe. Klasyczny wygląda jak oryginalny Quick Dial. Anori i Zmierzch mają szklane kafelki. Śliwka jest do dużej siatki z witrynami w grupach. Pulpit, Retro PC i Retro Mono zamieniają całość w pulpit z ikonami. Udało się coś ładnego? Zapisz to jako własny motyw albo wyeksportuj do pliku .json i daj komuś.

**Czego tu nie ma**

Nie ma konta. Nie ma chmury. Nie ma reklam ani serwisów z ikonami. Nic nie jest zbierane i nic nie jest nigdzie wysyłane, twoje ustawienia i obrazy zostają w twoim profilu Firefoksa. Jeśli potrzebujesz ich na innym komputerze, „Eksportuj kopię zapasową” zapisuje wszystko w jednym pliku. Przechodzisz z Quick Dial? Kliknij stronę prawym przyciskiem, wybierz „Importuj z Quick Dial…”, a twoje kafelki pojawią się takie, jakie były.

**Jedna rzecz, o której warto wiedzieć**

Quick Dial NG ustawia się też jako strona startowa, żeby kafelki było widać zaraz po uruchomieniu Firefoksa. Firefox raz zapyta, czy się zgadzasz. Zmienisz zdanie później? Ustawienia Firefoksa › Uruchamianie.

**Uprawnienia**

Jest ich kilka, a oto do czego służy każde.

- Zakładki. Kafelki to zakładki.
- Dostęp do wszystkich witryn. Potrzebny, żeby zrobić zrzut witryny, odczytać jej tytuł i pobrać ikonę. Zestawy ikon pochodzą z wydań tego projektu na GitHubie, i to tylko wtedy, gdy któryś pobierasz.
- Karty. Na czas zrzutu witryna otwiera się w karcie w tle, która potem się zamyka. Przycisk na pasku narzędzi też otwiera szybkie wybieranie lub ustawienia.
- Menu. Menu prawego przycisku na stronie i na przycisku paska narzędzi.
- Pamięć. Ustawienia, motywy i obrazy muszą gdzieś mieszkać.

Działa w Firefoksie 140 i nowszym, tylko na komputerze. Mówi w 12 językach, między innymi po ukraińsku, chorwacku, niemiecku i polsku, i dopasowuje się do języka Firefoksa, chyba że wybierzesz inny w ustawieniach.

Robię to sam. Kod jest otwarty (MPL 2.0). Jeśli coś nie działa albo czegoś brakuje, napisz mi na [GitHubie](https://github.com/YuriyWozniak/quickdial-ng/issues). Czytam wszystko.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Szybkie wybieranie jako pulpit: ikony z nazwami na twojej tapecie, w kolumnach przy krawędziach, z folderami. |
| `dial-zones.png` | Duża siatka z witrynami zgrupowanymi w rogach i wolnym miejscem między grupami. |
| `dial-categories.png` | Według kategorii: w każdej grupie ulubione witryny są kafelkami, a reszta jest w folderach. |
| `dial-folder.png` | Otwarty folder z kafelkiem Wstecz. |
| `dial-anori.png` | Zwykłe szybkie wybieranie we wbudowanym motywie Anori: szklane kafelki i tytuły na obrazach. |
| `settings.png` | Ustawienia › Motywy: obejrzyj motyw, zastosuj go albo zapisz, wyeksportuj i zaimportuj własny. Ustawienia są jasne lub ciemne, tak jak Firefox. |
| `properties.png` | Właściwości zakładki: kafelek taki, jaki widać na stronie, z obrazem strony, ikoną witryny, ikoną z zestawu lub własnym obrazem. |
