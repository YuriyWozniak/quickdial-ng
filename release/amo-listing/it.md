# Italian

## Summary

```
I tuoi segnalibri come accesso rapido in ogni nuova scheda. Riquadri con anteprime, icone dei siti o immagini tue, cartelle, temi e il tuo sfondo. Nessun account, niente pubblicità, nessun dato raccolto.
```

## Description

```markdown
Apri una nuova scheda e i tuoi siti preferiti sono già lì, su riquadri che disponi come preferisci. Ogni riquadro è un normale segnalibro di Firefox, quindi non c’è un altro elenco da tenere in ordine.

**Cosa trovi**

- Una griglia con tutte le righe e le colonne che vuoi, e celle vuote dove preferisci lasciare spazio
- Un’immagine su ogni riquadro, che sia l’anteprima del sito come lo vedi tu (anche dopo l’accesso), la sua icona o un’immagine tua
- Tre set di icone con licenza libera, scaricati solo su tua richiesta
- Cartelle direttamente nella pagina, con righe e colonne proprie se vuoi
- Sette temi, e il tuo sfondo dietro i riquadri
- Aspetto chiaro e scuro, come Firefox
- Tutta la configurazione in un unico file, come backup o per un altro computer

**Come funziona**

Tutti i riquadri si trovano in una normale cartella di segnalibri chiamata “Quick Dial”. Ogni segnalibro che ci metti diventa un riquadro, e lo stesso vale per le sottocartelle. Firefox Sync li sincronizza con gli altri tuoi computer come tutti gli altri segnalibri. Solo le immagini restano sul computer in cui sono state create. Non serve aprire il gestore dei segnalibri, perché puoi aggiungere, modificare, spostare ed eliminare i riquadri direttamente dalla pagina.

**Aspetto**

Si può personalizzare quasi tutto, dal numero di righe e colonne alla forma dei riquadri, ai margini, ai titoli e allo sfondo. Puoi anche mostrare le linee della griglia, sempre oppure solo mentre sposti un riquadro. Non hai voglia di regolare tutto a mano? Scegli un tema già pronto. Classico ricorda il Quick Dial originale, Anori e Crepuscolo hanno un effetto vetro, mentre Prugna è adatto a una griglia grande con i siti raggruppati. Con Desktop, PC retrò e Retrò mono la pagina sembra un desktop pieno di icone. Se trovi una combinazione che ti piace, salvala come tema personale o esportala in un file .json da condividere.

**Privacy**

Nessun account da creare, niente cloud, pubblicità o servizi esterni per le icone. L’estensione non raccoglie né invia dati, e sia le impostazioni sia le immagini restano nel tuo profilo di Firefox. Per portarle su un altro computer scegli “Esporta backup”, che salva tutto in un unico file. Se arrivi da Quick Dial, fai clic destro sulla pagina e scegli “Importa da Quick Dial…”. Ritroverai i tuoi riquadri così come li avevi lasciati.

**Perché l’ho creata**

Prima avevo [Quick Dial](https://addons.mozilla.org/firefox/addon/quick-dial/) di MatMoul e mi trovavo bene. Più riquadri aggiungevo, però, più Firefox ci metteva ad avviarsi. Alla fine ne ho fatto un fork e ho cambiato il modo in cui vengono salvate le immagini. Nel mio profilo occupavano 10,5 MB, ora circa 1,5 MB, e Firefox si avvia più in fretta. Potevo anche fermarmi lì, ma ci ho preso gusto. Così sono arrivati i temi, le icone dei siti e perfino un aspetto che ricorda il desktop del computer.

**Buono a sapersi**

Quick Dial NG diventa anche la tua pagina iniziale, così trovi i riquadri appena apri Firefox. Il browser ti chiederà conferma una sola volta. Puoi cambiarla quando vuoi in Impostazioni di Firefox › Pagina iniziale.

**Permessi**

Ecco a cosa serve ciascuno.

- Segnalibri. Sono loro a formare i riquadri.
- Accesso a tutti i siti web. Serve per creare le anteprime e per recuperare titolo e icona dei siti. I set di icone provengono dalla pagina GitHub del progetto, e solo se decidi di scaricarli.
- Schede. Per creare un’anteprima l’estensione apre il sito in una scheda in secondo piano e poi la chiude. Anche il pulsante nella barra degli strumenti apre una scheda con i riquadri o le impostazioni.
- Menu. Per le voci del menu contestuale della pagina e del pulsante nella barra degli strumenti.
- Archiviazione. Qui vengono salvati impostazioni, temi e immagini.

Serve Firefox 153 o versioni successive, solo su computer. L’interfaccia è tradotta in 14 lingue, tra cui ucraino, croato, tedesco e polacco. Di solito segue la lingua di Firefox, ma nelle impostazioni puoi sceglierne un’altra.

Sviluppo l’estensione da solo e il codice è aperto (MPL 2.0). Se qualcosa non funziona o senti la mancanza di qualcosa, scrivimi su [GitHub](https://github.com/YuriyWozniak/quickdial-ng/issues). Leggo tutti i messaggi. E se ti piace, una breve recensione in questa pagina aiuta altre persone a trovarla.
```

## Screenshots

| File | Caption |
|---|---|
| `dial-dusk.png` | I tuoi siti preferiti in ogni nuova scheda, qui con il tema integrato Crepuscolo e uno sfondo. |
| `dial-desktop.png` | In stile desktop: icone con il nome e cartelle sul tuo sfondo, allineate lungo i bordi. |
| `settings-themes.png` | Impostazioni › Temi: prova e applica un tema, oppure salva, esporta e importa i tuoi. Aspetto chiaro o scuro, come Firefox. |
| `settings-tiles.png` | Impostazioni › Riquadri: bordi, angoli, effetto vetro, ombra ed effetti al passaggio del mouse, con anteprima dal vivo. |
| `dial-groups.png` | Lascia celle vuote per tenere i siti in gruppi, con le cartelle per tutto il resto. |
| `settings-grid.png` | Impostazioni › Griglia: righe e colonne, forma dei riquadri, margine della pagina e linee tra le celle. |
| `properties-icons.png` | Proprietà del segnalibro, con l’anteprima del riquadro. Come immagine puoi usare la pagina, l’icona del sito, un’icona di un set o un file tuo. |
| `settings-page.png` | Impostazioni › Pagina: l’immagine di sfondo, il colore principale e la lingua. |
| `dial-retro-pc.png` | Il tema integrato PC retrò: un desktop di fine anni ’90 nella tua nuova scheda. |
