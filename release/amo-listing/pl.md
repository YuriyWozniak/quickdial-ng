# Polish

## Summary

```
Szybkie wybieranie na każdej nowej karcie, z twoich zakładek. Kafelki ze zrzutami stron, ikonami witryn lub własnymi obrazkami, foldery, motywy i twoja tapeta. Bez konta, bez reklam i bez zbierania danych.
```

## Description

```markdown
Otwierasz nową kartę, a ulubione witryny już tam są, na kafelkach ułożonych tak, jak lubisz. Każdy kafelek to zwykła zakładka Firefoksa, więc nie musisz pilnować osobnej listy.

**Co dostajesz**

- Siatkę z dowolną liczbą wierszy i kolumn oraz pustymi polami tam, gdzie chcesz zostawić odstęp
- Obrazek na każdym kafelku, czy to zrzut strony takiej, jaką widzisz (także po zalogowaniu), ikona witryny, czy własny obrazek
- Trzy zestawy ikon na otwartej licencji, pobierane tylko na twoje życzenie
- Foldery na samej stronie, a jeśli chcesz, każdy z własną liczbą wierszy i kolumn
- Siedem motywów i twoją tapetę za kafelkami
- Jasny i ciemny wygląd, tak jak w Firefoksie
- Całą konfigurację w jednym pliku, jako kopię zapasową albo na inny komputer

**Jak to działa**

Wszystkie kafelki znajdują się w zwykłym folderze zakładek o nazwie „Quick Dial”. Każda dodana do niego zakładka staje się kafelkiem, podobnie jak każdy podfolder. Firefox Sync synchronizuje je z innymi komputerami tak samo jak resztę zakładek, tylko obrazy zostają na tym komputerze, na którym powstały. Nie trzeba otwierać menedżera zakładek, bo kafelki dodasz, zmienisz, przesuniesz i usuniesz bezpośrednio na stronie.

**Wygląd**

Dostosować można prawie wszystko, od liczby wierszy i kolumn po kształt kafelków, odstępy, tytuły i tło. Możesz też włączyć linie siatki, widoczne stale albo tylko podczas przesuwania kafelka. Nie chce ci się niczego ustawiać? Wybierz gotowy motyw. Klasyczny przypomina oryginalny Quick Dial, Anori i Zmierzch mają efekt szkła, a Śliwka sprawdza się przy dużej siatce, na której witryny są podzielone na grupy. Z motywami Pulpit, Retro PC i Retro Mono strona wygląda jak pulpit z ikonami. Własny wygląd możesz zapisać jako nowy motyw albo wyeksportować do pliku .json i komuś przekazać.

**Prywatność**

Nie trzeba zakładać konta, nie ma chmury, reklam ani zewnętrznych serwisów z ikonami. Rozszerzenie nie zbiera ani nie wysyła żadnych danych, a ustawienia i obrazy zostają w twoim profilu Firefoksa. Aby przenieść je na inny komputer, wybierz „Eksportuj kopię zapasową”, a wszystko zapisze się w jednym pliku. Jeśli przechodzisz z Quick Dial, kliknij stronę prawym przyciskiem myszy i wybierz „Importuj z Quick Dial…”. Kafelki zostaną przeniesione bez zmian.

**Dlaczego to zrobiłem**

Wcześniej miałem [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) autorstwa MatMoula i byłem z niego zadowolony. Im więcej jednak przybywało kafelków, tym dłużej uruchamiał się Firefox. W końcu zrobiłem forka i zmieniłem sposób zapisywania obrazów. W moim profilu zajmowały 10,5 MB, a teraz około 1,5 MB, i Firefox startuje szybciej. Mogłem na tym poprzestać, ale się wciągnąłem. Tak pojawiły się motywy, ikony witryn, a nawet wygląd przypominający pulpit komputera.

**Warto wiedzieć**

Quick Dial NG staje się też stroną startową, więc kafelki widać od razu po uruchomieniu Firefoksa. Przeglądarka jeden raz poprosi o zgodę. Stronę startową możesz zmienić w każdej chwili w menu Ustawienia Firefoksa › Uruchamianie.

**Uprawnienia**

Oto do czego służą poszczególne uprawnienia.

- Zakładki. To z nich powstają kafelki.
- Dostęp do wszystkich witryn. Pozwala robić zrzuty stron oraz pobierać ich tytuły i ikony. Zestawy ikon pochodzą ze strony tego projektu w serwisie GitHub i są pobierane tylko wtedy, gdy je wybierzesz.
- Karty. Aby zrobić zrzut, rozszerzenie otwiera stronę w karcie w tle, a potem ją zamyka. Przycisk na pasku narzędzi także otwiera kartę z kafelkami lub ustawieniami.
- Menu. Polecenia w menu kontekstowym strony i przycisku na pasku narzędzi.
- Pamięć. Tu zapisywane są ustawienia, motywy i obrazy.

Wymagany jest Firefox 153 lub nowszy, tylko na komputerze. Interfejs przetłumaczono na 14 języków, w tym ukraiński, chorwacki, niemiecki i polski. Domyślnie używany jest język Firefoksa, ale w ustawieniach możesz wybrać inny.

Rozwijam to rozszerzenie sam, a jego kod jest otwarty (MPL 2.0). Jeśli coś nie działa albo czegoś ci brakuje, napisz na [GitHubie](https://github.com/YuriyWozniak/quickdial-ng/issues). Czytam wszystkie zgłoszenia. A jeśli rozszerzenie ci się podoba, krótka recenzja na tej stronie pomoże innym je znaleźć.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-dusk.png` | Ulubione witryny na każdej nowej karcie, tutaj we wbudowanym motywie Zmierzch z tapetą. |
| `dial-desktop.png` | Strona jak pulpit: podpisane ikony i foldery na twojej tapecie, ułożone wzdłuż krawędzi. |
| `settings-themes.png` | Ustawienia › Motywy: obejrzyj i zastosuj gotowy motyw albo zapisz, wyeksportuj lub zaimportuj własny. Wygląd jasny lub ciemny, tak jak w Firefoksie. |
| `settings-tiles.png` | Ustawienia › Kafelki: obramowania, narożniki, efekt szkła, cień i efekty po najechaniu myszą, z podglądem na żywo. |
| `dial-groups.png` | Zostaw puste pola, a witryny będą ułożone w grupy, reszta trafi do folderów. |
| `settings-grid.png` | Ustawienia › Siatka: wiersze i kolumny, kształt kafelków, margines strony i linie między polami. |
| `properties-icons.png` | Właściwości zakładki z podglądem kafelka. Obrazem może być zrzut strony, ikona witryny, ikona z zestawu lub własny obrazek. |
| `settings-page.png` | Ustawienia › Strona: obraz tła, kolor akcentu i język. |
| `dial-retro-pc.png` | Wbudowany motyw Retro PC: pulpit z końca lat 90. na twojej nowej karcie. |
