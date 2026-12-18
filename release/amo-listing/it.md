# Italian

## Summary

```
Accesso rapido per la nuova scheda, fatto con i tuoi segnalibri. Schermate, icone dei siti o immagini tue, cartelle, temi. L’ho fatto per me, perché volevo che Quick Dial si avviasse più in fretta. Non viene raccolto nulla.
```

## Description

```markdown
Questa è la pagina della nuova scheda che uso tutti i giorni. Una griglia di riquadri, nient’altro, e ogni riquadro è uno dei miei segnalibri.

Prima usavo [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) di MatMoul, e mi piaceva. Poi i riquadri sono aumentati e Firefox ha cominciato ad avviarsi più lentamente. Mi è bastato per farne un fork e rifare il modo in cui vengono salvate le immagini. Nel mio profilo 10,5 MB di immagini sono scesi a circa 1,5 MB, e Firefox si avvia più in fretta. Avrei dovuto fermarmi lì. Non l’ho fatto, e così adesso ci sono i temi, le icone dei siti e un accesso rapido che sa fingersi il desktop di un computer.

**Come funziona**

C’è una cartella di segnalibri che si chiama “Quick Dial”. Qualunque cosa ci metti diventa un riquadro. Una sottocartella diventa un riquadro cartella. Sono normali segnalibri, quindi Firefox Sync li porta da solo sugli altri tuoi computer (solo le immagini restano dove sono state fatte). E sì, puoi aggiungere, modificare, trascinare ed eliminare i riquadri direttamente nella pagina, senza aprire il gestore dei segnalibri.

**Immagini**

Un riquadro può mostrare una schermata del sito così come lo vedi tu, anche dopo l’accesso. Non ti piacciono le schermate? Usa l’icona del sito. Se il sito non ne ha una, compare una lettera. Ci sono anche tre set di icone liberi, scaricati solo se lo chiedi. Oppure incolla, trascina o carica una qualsiasi immagine tua.

**Aspetto**

Si può cambiare quasi tutto. Righe e colonne, forma dei riquadri, margini, titoli, lo sfondo. Anche le linee della griglia, se vuoi vedere le celle, sempre o solo mentre trascini un riquadro. Se ti sembra un lavoro, scegli un tema ed è fatta. Classico somiglia al Quick Dial originale. Anori e Crepuscolo hanno riquadri di vetro. Prugna è per una griglia grande con i siti in gruppi. Desktop, PC retrò e Retrò mono trasformano tutto in un desktop con le icone. Hai trovato un aspetto che ti piace? Salvalo come tema tuo, oppure esportalo in un file .json e regalalo a qualcuno.

**Quello che non c’è**

Nessun account. Nessun cloud. Niente pubblicità, niente servizi di favicon. Non viene raccolto nulla e non viene inviato nulla da nessuna parte, impostazioni e immagini restano nel tuo profilo di Firefox. Se ti servono su un altro PC, “Esporta backup” mette tutto in un file. Arrivi da Quick Dial? Fai clic destro sulla pagina, scegli “Importa da Quick Dial…” e i tuoi riquadri arrivano com’erano.

**Una cosa da sapere**

Quick Dial NG si imposta anche come pagina iniziale, così vedi i riquadri appena si avvia Firefox. Firefox ti chiederà una volta se va bene. Hai cambiato idea più tardi? Impostazioni di Firefox › Pagina iniziale.

**Permessi**

Ne chiede alcuni, ed ecco a che cosa serve ciascuno.

- Segnalibri. I riquadri sono segnalibri.
- Accesso a tutti i siti web. Serve per catturare l’immagine di un sito, leggerne il titolo e prenderne l’icona. I set di icone arrivano dalle versioni pubblicate di questo progetto su GitHub, e solo quando ne scarichi uno.
- Schede. Una cattura apre il sito in una scheda in secondo piano e poi la chiude. Anche il pulsante nella barra degli strumenti apre l’accesso rapido o le impostazioni.
- Menu. I menu del clic destro sulla pagina e sul pulsante nella barra degli strumenti.
- Archiviazione. Impostazioni, temi e immagini devono pur vivere da qualche parte.

Funziona con Firefox 140 o successivo, solo su computer. Parla 12 lingue, tra cui ucraino, croato, tedesco e polacco, e segue la lingua di Firefox a meno che tu non ne scelga un’altra nelle impostazioni.

Lo faccio da solo. È open source (MPL 2.0). Se qualcosa non funziona o manca, dimmelo su [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Leggo tutto.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-desktop.png` | L’accesso rapido come un desktop: icone con il loro nome sul tuo sfondo, in colonne ai lati, con le cartelle. |
| `dial-zones.png` | Una griglia grande con i siti raggruppati negli angoli e spazio tra i gruppi. |
| `dial-categories.png` | Ordinati per categoria: in ogni gruppo i preferiti sono riquadri e il resto sta nelle cartelle. |
| `dial-folder.png` | Una cartella aperta, con il riquadro Indietro. |
| `dial-anori.png` | Il solito accesso rapido nel tema integrato Anori: riquadri di vetro e titoli sopra le immagini. |
| `settings.png` | Impostazioni › Temi: guarda l’anteprima di un tema, applicalo, oppure salva, esporta e importa il tuo. Le impostazioni seguono la modalità chiara o scura di Firefox. |
| `properties.png` | Proprietà del segnalibro: il riquadro così come appare, con l’immagine della pagina, l’icona del sito, un’icona di un set o un’immagine tua. |
