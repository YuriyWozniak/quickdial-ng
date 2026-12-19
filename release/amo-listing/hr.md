# Croatian

## Summary

```
Tvoje zabilješke kao pločice na svakoj novoj kartici, sa snimkama stranica, ikonama ili vlastitim slikama, mapama i temama. Napravio sam ga za sebe jer sam htio da se Quick Dial brže pokreće. Ne prikuplja nikakve podatke.
```

## Description

```markdown
Ovu stranicu nove kartice napravio sam za sebe i koristim je svaki dan. To je jednostavna mreža pločica, a iza svake je jedna od mojih zabilješki.

Prije sam koristio [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) autora MatMoul i bio sam njime zadovoljan. No što sam imao više pločica, Firefox se sporije pokretao. Na kraju sam napravio fork i promijenio način spremanja slika. U mom profilu zauzimale su 10,5 MB, a sada oko 1,5 MB, i Firefox se pokreće brže. Mogao sam tu i stati, ali sam se zanio, pa su stigle i teme, ikone stranica, čak i izgled radne površine računala.

**Kako radi**

Sve su pločice u običnoj mapi sa zabilješkama koja se zove „Quick Dial”. Dodaš li u nju zabilješku, pojavi se nova pločica, a i svaka podmapa dobije svoju. Firefox Sync sinkronizira ih s tvojim drugim računalima kao i sve ostale zabilješke, samo slike ostaju na računalu na kojem su nastale. Upravitelj zabilješki ti ne treba jer pločice dodaješ, uređuješ, premještaš i brišeš izravno na stranici.

**Slike**

Na pločici može biti snimka stranice točno onakve kakvu je ti vidiš, i kad si prijavljen. Ako ti se snimke ne sviđaju, odaberi ikonu stranice, a ako je stranica nema, umjesto nje prikazat će se slovo. Na raspolaganju su i tri skupa ikona s otvorenom licencom, koji se preuzimaju samo ako ih zatražiš. Možeš i zalijepiti, dovući ili učitati bilo koju svoju sliku.

**Izgled**

Prilagoditi se može gotovo sve, od broja redova i stupaca do oblika pločica, razmaka, naslova i pozadine. Možeš uključiti i linije mreže, koje se vide stalno ili samo dok premještaš pločicu. Ne da ti se namještati? Odaberi gotovu temu. Klasična podsjeća na izvorni Quick Dial, Anori i Sumrak imaju pločice poput stakla, a Šljiva je zgodna za veliku mrežu u kojoj su stranice podijeljene u skupine. Uz teme Radna površina, Retro PC i Retro mono stranica izgleda kao radna površina s ikonama. Vlastiti izgled možeš spremiti kao novu temu ili ga izvesti u .json datoteku i podijeliti s drugima.

**Privatnost**

Nema registracije, oblaka, oglasa ni vanjskih servisa za ikone. Dodatak ne prikuplja i nikamo ne šalje tvoje podatke, a postavke i slike ostaju u tvom profilu Firefoxa. Želiš li ih prenijeti na drugo računalo, odaberi „Izvezi sigurnosnu kopiju” i sve će biti spremljeno u jednu datoteku. Ako prelaziš s Quick Diala, klikni stranicu desnom tipkom miša i odaberi „Uvezi iz Quick Diala…”. Pločice će ostati iste kakve su bile.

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

Dodatak razvijam sâm, a kôd je otvoren (MPL 2.0). Ako nešto ne radi ili ti nešto nedostaje, javi se na [GitHubu](https://github.com/YuriyWozniak/quickdial-ng/issues). Pročitam svaku poruku.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | Stranica kao radna površina: ikone s nazivima i mape na tvojoj pozadini, poredane uz rubove. |
| `dial-zones.png` | Velika mreža sa stranicama raspoređenima u skupine po kutovima. |
| `dial-categories.png` | Stranice po kategorijama: najdraže su uvijek pri ruci, a ostale u mapama. |
| `dial-folder.png` | Otvorena mapa. Pločica Natrag vraća te razinu više. |
| `dial-anori.png` | Klasične pločice u ugrađenoj temi Anori: efekt stakla i naslovi preko slika. |
| `settings.png` | Postavke › Teme: pregledaj i primijeni gotovu temu ili spremi, izvezi i uvezi vlastitu. Svijetli ili tamni izgled prati Firefox. |
| `properties.png` | Svojstva zabilješke: pločica je prikazana kao na stranici. Slika može biti snimka stranice, njezina ikona, ikona iz skupa ili vlastita slika. |
