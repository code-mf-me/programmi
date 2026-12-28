---
type: Reference
title: "Calcolo finanziamento da rata — funzionalità"
description: "Riferimento funzionale del programma statico Calcolo Finanziamento da Rata: dati una rata mensile, una durata, un TAN e un TAEG, calcola capitale finanziato, interessi, spese implicite e piano di ammortamento, con export CSV e stampa."
resource: "https://code-mf-me.github.io/programmi/finanziamento-rata/"
tags:
  - finanziamento
  - rata
  - TAN
  - TAEG
  - piano-di-ammortamento
  - csv
  - programma-statico
---

# Scopo

Programma statico a pagina singola (HTML con CSS e JavaScript inline, nessuna dipendenza esterna) che esegue il calcolo inverso del finanziamento: a partire da una **rata mensile desiderata**, dalla **durata in mesi**, dal **TAN** e dal **TAEG**, determina il capitale finanziabile (lordo sul TAN e netto sul TAEG), gli interessi, il costo complessivo del credito, le spese implicite e il piano di ammortamento rata per rata sviluppato sul TAN. Il titolo della pagina è «Calcolo Finanziamento da Rata - TAN & TAEG».

# Funzionalità

- **Quattro parametri con doppio controllo sincronizzato** (campo numerico + slider): la modifica di un campo numerico aggiorna lo slider e viceversa, con ricalcolo automatico a ogni evento `input`, senza pulsante di calcolo.
  - *Rata mensile* (€): campo 10–10000, step 5, valore iniziale 350; slider 50–2500, step 10.
  - *Durata* (mesi): campo 1–360, step 1, valore iniziale 48; slider 6–120, step 6. Un'etichetta dinamica converte i mesi in anni/mesi (es. «4 anni», «4 anni e 6 mesi»).
  - *TAN* (%): campo 0–40, step 0.05, valore iniziale 6.00; slider 0–20, step 0.1.
  - *TAEG* (%): campo 0–50, step 0.05, valore iniziale 6.95; slider 0–25, step 0.1.
- **Avviso sui tassi**: messaggio visibile quando il TAEG è inferiore al TAN (e TAEG > 0), con nota che di norma il TAEG è uguale o superiore perché include le spese.
- **Risultati in evidenza (KPI) su quattro righe**:
  1. *TAN*: rata mensile, interessi (TAN), saldo totale (rata × numero mesi), con indicazione del numero di rate e della durata in anni/mesi.
  2. *TAEG*: rata pagata, interessi e costi (TAEG), saldo totale.
  3. *TAN*: capitale iniziale finanziato (lordo), calcolato sul TAN.
  4. *TAEG*: capitale iniziale TAEG (netto) e spese TAEG (differenza vs TAN), con dicitura che richiama istruttoria, incasso rata, bolli/oneri.
- **Barra grafica a segmenti** («Composizione di ogni rata versata»): tre segmenti — capitale netto (blu), interessi TAN (ambra), spese TAEG (verde) — con larghezze percentuali, etichette testuali nei segmenti solo sopra soglie prefissate (12%, 8%, 6%), legenda con percentuali a un decimale e indicazione del costo globale del prestito.
- **Piano di ammortamento rata per rata** (sviluppato sul TAN) in tabella scorrevole con intestazione fissa: colonne Rata, Importo Rata, Quota Capitale, Quota Interessi, Capitale Residuo; evidenziazione delle righe di fine anno (ogni 12 rate, esclusa l'ultima); ultima rata ricalcolata in modo da azzerare il capitale residuo.
- **Export Excel (CSV)** del piano di ammortamento (sul TAN) tramite scaricamento da parte del browser.
- **Stampa / Salva PDF** tramite la funzione di stampa del browser, con foglio di stile `@media print` dedicato (nasconde slider e pulsanti, espande la tabella, adatta i colori).

# Input e output

**Input** (tutti numerici, letti a ogni modifica):

| Parametro | Campo numerico | Slider | Valore iniziale |
|---|---|---|---|
| Rata mensile | 10–10000 €, step 5 | 50–2500 €, step 10 | 350 € |
| Durata | 1–360 mesi, step 1 | 6–120 mesi, step 6 | 48 mesi |
| TAN | 0–40%, step 0.05 | 0–20%, step 0.1 | 6.00% |
| TAEG | 0–50%, step 0.05 | 0–25%, step 0.1 | 6.95% |

I valori letti dai campi sono normalizzati con limitazione inferiore: rata ≥ 0, mesi ≥ 1, TAN ≥ 0, TAEG ≥ 0; i valori non numerici sono trattati come 0 (per la durata come 1). Gli slider sono riposizionati a ogni ricalcolo con limitazione ai loro massimi (2500, 120, 20, 25): un valore del campo oltre il massimo dello slider resta nel campo, mentre lo slider si ferma al proprio massimo.

**Calcoli** (formule esatte del sorgente):

- Tasso mensile: `i = (tasso annuo / 100) / 12`.
- Capitale da rata (valore attuale di una rendita costante): `C = R × (1 − (1 + i)^−n) / i`; se il tasso è ≤ 0, `C = R × n`; se rata ≤ 0 o mesi ≤ 0, `C = 0`.
- Capitale lordo (TAN): formula applicata al TAN. Saldo totale: `R × n`. Interessi TAN: `max(0, saldo totale − capitale TAN)`.
- Capitale netto (TAEG): stessa formula applicata al TAEG. Interessi e costi TAEG: `max(0, saldo totale − capitale netto TAEG)`. Spese TAEG: `max(0, capitale TAN − capitale netto TAEG)`.
- Piano di ammortamento (sul TAN): per ogni rata, quota interessi = residuo × i, quota capitale = rata − quota interessi, residuo decrementato con limitazione a 0; all'ultima rata la quota capitale è l'intero residuo, l'importo rata è ricalcolato come quota capitale + quota interessi e il residuo è azzerato.
- Barra grafica: percentuali calcolate sul saldo totale (base minima 1): capitale netto TAEG, interessi TAN e spese TAEG.

**Output**: KPI numerici formattati in locale `it-IT` con due decimali e simbolo €; barra grafica con legenda percentuale; tabella del piano completa (360 righe con la durata massima dicharata); file CSV scaricabile; vista di stampa/PDF.

**Valori iniziali del scenario (nessun dato personale)**: rata 350 €, durata 48 mesi (4 anni), TAN 6.00%, TAEG 6.95%; saldo totale versato 16.800,00 € (350 × 48).

# Dati, export e dipendenze

- **Dati trattati**: solo i quattro parametri numerici inseriti dall'utente; nessun dato personale, nessun dato di conto o di identità. I valori iniziali sono costanti nel sorgente.
- **Persistenza**: `localStorage` con chiave `programmi_finanziamento_rata_state` (stato corrente con timestamp) e `programmi_finanziamento_rata_storico` (array degli ultimi 50 stati con timestamp). Salvataggio automatico con debounce 800 ms; ripristino all'avvio.
- **Sincronizzazione cloud (opzionale)**: tramite il modulo condiviso `assets/airtable-sync.js`, con login «Connetti con Google» (OAuth 2.0 PKCE su Airtable), indicatore di stato e pulsante di connessione nell'angolo in alto a destra. Ogni salvataggio locale viene inviato anche alla base Airtable `programmi-backup` (tabella `simulazioni`, campo `app` = questo programma); offline si salvano solo i dati locali in una coda di sincronizzazione, e al ritorno della connessione avviene la sincronizzazione bidirezionale per timestamp (push dei locali più recenti, pull dei remoti più recenti, applicati con l'evento `airtable:pull`).
- **Import**: file JSON con stato corrente e storico; se il timestamp del file è precedente a quello in `localStorage`, viene chiesta conferma prima di sovrascrivere.
- **Export**: CSV del piano TAN (`piano_ammortamento_da_rata.csv`) e JSON completo (`finanziamento_rata_backup_<data>.json`) con stato corrente + storico.
- **Stampa**: `window.print()` con CSS di stampa dedicato; nessun export PDF diretto.
- **Dipendenze e risorse esterne**: nessuna. CSS e JavaScript sono inline, i font sono di sistema, non esistono CDN, richieste di rete, immagini o altre risorse esterne.

# Comportamento da preservare

- Le formule esatte sopra indicate, incluse le limitazioni (`Math.max` su rata, mesi, tassi, interessi e spese), il caso tasso = 0 (capitale = rata × mesi) e la logica speciale dell'ultima rata con azzeramento del residuo.
- La doppia sincronizzazione campo numerico ↔ slider e la limitazione degli slider ai propri massimi quando i campi numerici li superano.
- Il ricalcolo completo a ogni evento `input` su qualunque controllo, inclusa la rigenerazione integrale del corpo tabella.
- L'avviso TAEG < TAN visibile solo quando TAEG > 0.
- La formattazione `it-IT` a due decimali con € in KPI e tabella; le percentuali della legenda a un decimale e le soglie di visibilità dei testi nei segmenti della barra (12% / 8% / 6%).
- L'evidenziazione delle righe di fine anno (`year-end`) ogni 12 rate, esclusa l'ultima.
- Il formato CSV: nome file, intestazione, separatore `;`, virgola decimale, sole colonne del piano TAN.
- Il comportamento di stampa: elementi `.no-print` e slider nascosti, tabella senza limite di altezza né area di scorrimento (l'intestazione non resta fissa su carta).

# Test di regressione

Per verificare il programma e confrontarlo con l'originale, eseguire dalla radice del progetto i comandi **`pnpm test`** e **`pnpm run test:compare`**. Il confronto diretto richiede la cartella locale `originali/`. Invarianti minimi da verificare:

- Con i valori iniziali (350 €, 48 mesi, TAN 6.00%, TAEG 6.95%) il saldo totale è 16.800,00 € nei due KPI «Saldo totale» (TAN e TAEG) e il numero di righe della tabella è 48.
- La somma delle quote capitale della tabella è pari al capitale lordo TAN e l'ultimo residuo è 0,00 €.
- Coerenza tra tabella, KPI e CSV (stessi valori a parità di scenario) e formato CSV invariato.
- Casi limite: TAN = 0, TAEG = 0, TAEG < TAN (con e senza avviso), durata 1 mese e 360 mesi, rata ai limiti dei campi.
- Sincronizzazione campo/slider anche oltre i massimi degli slider; stampa e scaricamento del CSV funzionanti.

# Limiti noti

Anomalie preesistenti segnalate (anche in `TODO.md`), senza proporne correzioni in questa migrazione:

- Il TAEG è trattato come un tasso nominale diviso per 12 (stessa formula del TAN) e non come tasso effettivo calcolato dai flussi di cassa; le «spese» sono derivate dalla differenza TAN − TAEG invece di separare istruttoria, incasso rata, bolli e altri costi.
- Limiti e step dei campi numerici differiscono da quelli degli slider; i valori oltre il massimo dello slider restano nel campo numerico. Inoltre i massimi dei campi numerici sono solo attributi HTML e non sono riapplicati dal codice: digitando un valore oltre il massimo (es. durata oltre 360 mesi) il calcolo lo accetta.
- La dicitura «Composizione di ogni rata versata» non è allineata al calcolo: le percentuali della barra sono aggregate sull'intero finanziamento, non sulla singola rata.
- Con TAEG = 0 o TAEG < TAN i segmenti della barra possono sommare oltre il 100% (le quote non formano una partizione del saldo in quei casi) e l'avviso non copre il caso TAEG = 0, essendo mostrato solo per 0 < TAEG < TAN.
- Ricalcolo completo a ogni evento `input` con rigenerazione di tutte le righe della tabella (360 con la durata massima dicharata, oltre se digitata manualmente): prestazioni e usabilità da verificare alle durate massime.
- Possibili differenze di centesimi per arrotondamento tra ultima rata, tabella, KPI e CSV; nessun arrotondamento intermedio nei calcoli.
- Export CSV limitato al piano TAN, senza BOM UTF-8 (possibili problemi di codifica all'apertura in Excel) e senza rilascio dell'Object URL dopo lo scaricamento.
- Nessuna persistenza dello stato al ricaricamento della pagina; accessibilità (etichette slider, tastiera, focus, contrasti) e test su browser diversi non verificati.
