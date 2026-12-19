# Polish

## Summary

```
Twoje zakładki jako kafelki na każdej nowej karcie, ze zrzutami stron, ikonami lub własnymi obrazkami, folderami i motywami. Zrobiłem to dla siebie, bo chciałem, żeby Quick Dial uruchamiał się szybciej. Nie zbiera żadnych danych.
```

## Description

```markdown
Tę stronę nowej karty zrobiłem dla siebie i korzystam z niej codziennie. To zwykła siatka kafelków, a pod każdym kryje się jedna z moich zakładek.

Wcześniej miałem [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) autorstwa MatMoula i byłem z niego zadowolony. Im więcej jednak przybywało kafelków, tym dłużej uruchamiał się Firefox. W końcu zrobiłem forka i zmieniłem sposób zapisywania obrazów. W moim profilu zajmowały 10,5 MB, a teraz około 1,5 MB, i Firefox startuje szybciej. Mogłem na tym poprzestać, ale się wciągnąłem. Tak pojawiły się motywy, ikony witryn, a nawet wygląd przypominający pulpit komputera.

**Jak to działa**

Wszystkie kafelki znajdują się w zwykłym folderze zakładek o nazwie „Quick Dial”. Każda dodana do niego zakładka staje się kafelkiem, podobnie jak każdy podfolder. Firefox Sync synchronizuje je z innymi komputerami tak samo jak resztę zakładek, tylko obrazy zostają na tym komputerze, na którym powstały. Nie trzeba otwierać menedżera zakładek, bo kafelki dodasz, zmienisz, przesuniesz i usuniesz bezpośrednio na stronie.

**Obrazy**

Kafelek może pokazywać zrzut strony dokładnie takiej, jaką widzisz, także po zalogowaniu. Jeśli zrzuty ci nie odpowiadają, wybierz ikonę witryny, a gdy witryna jej nie ma, zastąpi ją litera. Do dyspozycji są też trzy zestawy ikon na otwartej licencji, pobierane tylko na twoje życzenie. Możesz również wkleić, przeciągnąć lub wczytać dowolny własny obrazek.

**Wygląd**

Dostosować można prawie wszystko, od liczby wierszy i kolumn po kształt kafelków, odstępy, tytuły i tło. Możesz też włączyć linie siatki, widoczne stale albo tylko podczas przesuwania kafelka. Nie chce ci się niczego ustawiać? Wybierz gotowy motyw. Klasyczny przypomina oryginalny Quick Dial, Anori i Zmierzch mają efekt szkła, a Śliwka sprawdza się przy dużej siatce, na której witryny są podzielone na grupy. Z motywami Pulpit, Retro PC i Retro Mono strona wygląda jak pulpit z ikonami. Własny wygląd możesz zapisać jako nowy motyw albo wyeksportować do pliku .json i komuś przekazać.

**Prywatność**

Nie trzeba zakładać konta, nie ma chmury, reklam ani zewnętrznych serwisów z ikonami. Rozszerzenie nie zbiera ani nie wysyła żadnych danych, a ustawienia i obrazy zostają w twoim profilu Firefoksa. Aby przenieść je na inny komputer, wybierz „Eksportuj kopię zapasową”, a wszystko zapisze się w jednym pliku. Jeśli przechodzisz z Quick Dial, kliknij stronę prawym przyciskiem myszy i wybierz „Importuj z Quick Dial…”. Kafelki zostaną przeniesione bez zmian.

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

Rozwijam to rozszerzenie sam, a jego kod jest otwarty (MPL 2.0). Jeśli coś nie działa albo czegoś ci brakuje, napisz na [GitHubie](https://github.com/YuriyWozniak/quickdial-ng/issues). Czytam wszystkie zgłoszenia.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Strona jak pulpit: podpisane ikony i foldery na twojej tapecie, ułożone wzdłuż krawędzi. |
| `dial-zones.png` | Duża siatka z witrynami podzielonymi na grupy w rogach. |
| `dial-categories.png` | Witryny według kategorii: ulubione zawsze pod ręką, reszta w folderach. |
| `dial-folder.png` | Otwarty folder. Kafelek Wstecz prowadzi poziom wyżej. |
| `dial-anori.png` | Zwykłe kafelki we wbudowanym motywie Anori: efekt szkła i tytuły na obrazach. |
| `settings.png` | Ustawienia › Motywy: obejrzyj i zastosuj gotowy motyw albo zapisz, wyeksportuj lub zaimportuj własny. Wygląd jasny lub ciemny, tak jak w Firefoksie. |
| `properties.png` | Właściwości zakładki z podglądem kafelka. Obrazem może być zrzut strony, ikona witryny, ikona z zestawu lub własny obrazek. |
