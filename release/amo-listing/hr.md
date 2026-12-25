# Croatian

## Summary

```
Brzo biranje na svakoj novoj kartici, od tvojih zabilješki. Pločice sa snimkama stranica, ikonama ili vlastitim slikama, mape, teme i tvoja pozadina. Bez računa, bez oglasa i bez prikupljanja podataka.
```

## Description

```markdown
Otvoriš novu karticu, a omiljene stranice već su tu, na pločicama koje slažeš kako ti odgovara. Svaka je pločica obična zabilješka u Firefoxu, pa ne moraš održavati još jedan popis.

**Što dobivaš**

- Mrežu s onoliko redova i stupaca koliko želiš i praznim poljima gdje ti treba razmak
- Sliku na svakoj pločici, bilo da je to snimka stranice kakvu je ti vidiš (i kad si prijavljen), njezina ikona ili tvoja slika
- Tri skupa ikona s otvorenom licencom, koji se preuzimaju samo ako ih zatražiš
- Mape na samoj stranici, po želji s vlastitim redovima i stupcima
- Sedam tema i tvoju pozadinu iza pločica
- Svijetli i tamni izgled, kao u Firefoxu
- Sve postavke u jednoj datoteci, za sigurnosnu kopiju ili drugo računalo

**Kako radi**

Sve su pločice u običnoj mapi sa zabilješkama koja se zove „Quick Dial”. Dodaš li u nju zabilješku, pojavi se nova pločica, a i svaka podmapa dobije svoju. Firefox Sync sinkronizira ih s tvojim drugim računalima kao i sve ostale zabilješke, samo slike ostaju na računalu na kojem su nastale. Upravitelj zabilješki ti ne treba jer pločice dodaješ, uređuješ, premještaš i brišeš izravno na stranici.

**Izgled**

Prilagoditi se može gotovo sve, od broja redova i stupaca do oblika pločica, razmaka, naslova i pozadine. Možeš uključiti i linije mreže, koje se vide stalno ili samo dok premještaš pločicu. Ne da ti se namještati? Odaberi gotovu temu. Klasična podsjeća na izvorni Quick Dial, Anori i Sumrak imaju pločice poput stakla, a Šljiva je zgodna za veliku mrežu u kojoj su stranice podijeljene u skupine. Uz teme Radna površina, Retro PC i Retro mono stranica izgleda kao radna površina s ikonama. Vlastiti izgled možeš spremiti kao novu temu ili ga izvesti u .json datoteku i podijeliti s drugima.

**Privatnost**

Nema registracije, oblaka, oglasa ni vanjskih servisa za ikone. Dodatak ne prikuplja i nikamo ne šalje tvoje podatke, a postavke i slike ostaju u tvom profilu Firefoxa. Želiš li ih prenijeti na drugo računalo, odaberi „Izvezi sigurnosnu kopiju” i sve će biti spremljeno u jednu datoteku. Ako prelaziš s Quick Diala, klikni stranicu desnom tipkom miša i odaberi „Uvezi iz Quick Diala…”. Pločice će ostati iste kakve su bile.

**Zašto sam ga napravio**

Prije sam koristio [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) autora MatMoul i bio sam njime zadovoljan. No što sam imao više pločica, Firefox se sporije pokretao. Na kraju sam napravio fork i promijenio način spremanja slika. U mom profilu zauzimale su 10,5 MB, a sada oko 1,5 MB, i Firefox se pokreće brže. Mogao sam tu i stati, ali sam se zanio, pa su stigle i teme, ikone stranica, čak i izgled radne površine računala.

**Dobro je znati**

Quick Dial NG postaje i početna stranica, pa pločice vidiš čim pokreneš Firefox. Firefox će te jednom pitati slažeš li se s tim. Početnu stranicu možeš promijeniti kad god želiš u izborniku Postavke Firefoxa › Početna stranica.

**Dozvole**

Evo čemu služi svaka od njih.

- Zabilješke. Od njih nastaju pločice.
- Pristup svim web-stranicama. Potreban je za snimanje stranica te dohvaćanje njihovih naslova i ikona. Skupovi ikona preuzimaju se sa stranice ovog projekta na GitHubu, i to samo kad ih odabereš.
- Kartice. Za snimku se stranica otvori u pozadinskoj kartici, koja se zatim zatvori. I gumb na alatnoj traci otvara karticu s pločicama ili postavkama.
- Izbornici. Stavke u izborniku koji se otvara desnim klikom na stranici i na gumbu alatne trake.
- Pohrana. Ovdje se spremaju postavke, teme i slike.

Potreban je Firefox 153 ili noviji, samo na računalu. Sučelje je prevedeno na 14 jezika, među kojima su ukrajinski, hrvatski, njemački i poljski. Jezik je isti kao u Firefoxu, a drugi možeš odabrati u postavkama.

Dodatak razvijam sâm, a kôd je otvoren (MPL 2.0). Ako nešto ne radi ili ti nešto nedostaje, javi se na [GitHubu](https://github.com/YuriyWozniak/quickdial-ng/issues). Pročitam svaku poruku. A ako ti se dodatak sviđa, kratka recenzija na ovoj stranici pomaže drugima da ga pronađu.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-dusk.png` | Omiljene stranice na svakoj novoj kartici, ovdje u ugrađenoj temi Sumrak s pozadinskom slikom. |
| `dial-desktop.png` | Stranica kao radna površina: ikone s nazivima i mape na tvojoj pozadini, poredane uz rubove. |
| `settings-themes.png` | Postavke › Teme: pregledaj i primijeni gotovu temu ili spremi, izvezi i uvezi vlastitu. Svijetli ili tamni izgled prati Firefox. |
| `settings-tiles.png` | Postavke › Pločice: obrubi, kutovi, efekt stakla, sjena i efekti pri prelasku mišem, uz pregled uživo. |
| `dial-groups.png` | Ostavi prazna polja i stranice ostaju u skupinama, a sve ostalo stane u mape. |
| `settings-grid.png` | Postavke › Mreža: redovi i stupci, oblik pločica, margina stranice i linije između polja. |
| `properties-icons.png` | Svojstva zabilješke: pločica je prikazana kao na stranici. Slika može biti snimka stranice, njezina ikona, ikona iz skupa ili vlastita slika. |
| `settings-page.png` | Postavke › Stranica: pozadinska slika, boja isticanja i jezik. |
| `dial-retro-pc.png` | Ugrađena tema Retro PC: radna površina s kraja devedesetih na tvojoj novoj kartici. |
