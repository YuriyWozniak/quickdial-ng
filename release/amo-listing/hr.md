# Croatian

## Summary

```
Brzo biranje na novoj kartici, složeno od tvojih zabilješki. Snimke stranica, njihove ikone ili vlastite slike, mape, teme. Napravio sam ga za sebe jer sam htio da se Quick Dial brže pokreće. Ništa se ne prikuplja.
```

## Description

```markdown
Ovo je stranica nove kartice koju koristim svaki dan. Mreža pločica, ništa više, a svaka pločica je jedna od mojih zabilješki.

Prije toga koristio sam [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) autora MatMoul i sviđao mi se. Onda se pločica nakupilo i Firefox se počeo sporije pokretati. To je bilo dovoljno da napravim fork i preradim način na koji se slike spremaju. Na mom profilu 10,5 MB slika palo je na otprilike 1,5 MB i Firefox se pokreće brže. Tu sam trebao stati. Nisam, pa sada postoje teme, ikone stranica i brzo biranje koje se zna praviti da je radna površina računala.

**Kako radi**

Postoji jedna mapa sa zabilješkama koja se zove „Quick Dial”. Što god staviš u nju, pojavi se kao pločica. Podmapa postaje pločica mape. To su obične zabilješke, pa ih Firefox Sync sam prenosi na tvoja druga računala (samo slike ostaju tamo gdje su nastale). I da, pločice možeš dodavati, uređivati, povlačiti i brisati na samoj stranici, upravitelj zabilješki ne treba ni otvarati.

**Slike**

Pločica može prikazati snimku stranice onako kako je ti vidiš, i kad si prijavljen. Ne voliš snimke? Uzmi ikonu same stranice. Stranica bez ikone dobije slovo. Tu su i tri otvorena skupa ikona, koji se preuzimaju samo ako to zatražiš. Ili jednostavno zalijepi, dovuci ili učitaj bilo koju svoju sliku.

**Izgled**

Gotovo sve se može promijeniti. Redovi i stupci, oblik pločica, razmaci, naslovi, pozadina. I linije mreže, ako želiš vidjeti ćelije, stalno ili samo dok povlačiš pločicu. Ako to zvuči kao posao, odaberi temu i gotovo. Klasična izgleda kao izvorni Quick Dial. Anori i Sumrak imaju staklene pločice. Šljiva je za veliku mrežu sa stranicama u skupinama. Radna površina, Retro PC i Retro mono pretvaraju brzo biranje u radnu površinu s ikonama. Složio si izgled koji ti se sviđa? Spremi ga kao svoju temu ili ga izvezi u .json datoteku i daj nekome.

**Čega ovdje nema**

Nema računa. Nema oblaka. Nema oglasa ni vanjskih servisa za ikone. Ništa se ne prikuplja i ništa se nikamo ne šalje, tvoje postavke i slike ostaju u tvom profilu Firefoxa. Ako ih trebaš na drugom računalu, „Izvezi sigurnosnu kopiju” sprema sve u jednu datoteku. Dolaziš s Quick Diala? Klikni stranicu desnom tipkom, odaberi „Uvezi iz Quick Diala…” i tvoje pločice stižu onakve kakve su bile.

**Jedna stvar koju treba znati**

Quick Dial NG postavlja se i kao početna stranica, tako da pločice vidiš čim se Firefox pokrene. Firefox će te jednom pitati slažeš li se s time. Predomislio si se kasnije? Postavke Firefoxa › Početna stranica.

**Dozvole**

Traži ih nekoliko, a evo čemu koja služi.

- Zabilješke. Pločice su zabilješke.
- Pristup svim web-stranicama. Potreban je za snimku stranice, čitanje njezina naslova i dohvaćanje ikone. Skupovi ikona dolaze iz izdanja ovog projekta na GitHubu, i to samo kad ih preuzmeš.
- Kartice. Za snimku se stranica otvori u kartici u pozadini, koja se zatim zatvori. I gumb na alatnoj traci otvara brzo biranje ili postavke.
- Izbornici. Izbornici desne tipke na stranici i na gumbu alatne trake.
- Pohrana. Postavke, teme i slike moraju negdje živjeti.

Radi u Firefoxu 140 i novijem, samo na računalu. Govori 12 jezika, među njima ukrajinski, hrvatski, njemački i poljski, i prati jezik Firefoxa osim ako u postavkama ne odabereš drugi.

Ovo radim sam. Otvorenog je koda (MPL 2.0). Ako nešto ne radi ili nešto nedostaje, javi mi na [GitHubu](https://github.com/YuriyWozniak/quickdial-ng/issues). Čitam sve.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Brzo biranje kao radna površina: ikone s nazivima na tvojoj pozadini, u stupcima uz rubove, s mapama. |
| `dial-zones.png` | Velika mreža sa stranicama grupiranima u kutovima i praznim prostorom između skupina. |
| `dial-categories.png` | Po kategorijama: u svakoj skupini omiljene stranice su pločice, a ostale su u mapama. |
| `dial-folder.png` | Otvorena mapa s pločicom Natrag. |
| `dial-anori.png` | Uobičajeno brzo biranje u ugrađenoj temi Anori: staklene pločice i naslovi preko slika. |
| `settings.png` | Postavke › Teme: pregledaj temu, primijeni je ili spremi, izvezi i uvezi vlastitu. Postavke prate svijetli ili tamni način rada Firefoxa. |
| `properties.png` | Svojstva zabilješke: pločica kakva je na brzom biranju, sa slikom stranice, ikonom stranice, ikonom iz skupa ili vlastitom slikom. |
