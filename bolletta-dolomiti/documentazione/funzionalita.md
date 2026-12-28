---
type: Reference
title: "Calcolo bollette luce Dolomiti Energia — funzionalità e comportamento"
description: "Concetto OKF di tipo Reference per il programma statico bolletta-dolomiti: descrizione completa di controlli, calcoli, interazioni, export/import, stampa, persistenza e dipendenze, con comportamento da preservare, test di regressione e limiti noti."
resource: "https://code-mf-me.github.io/programmi/bolletta-dolomiti/"
tags:
  - bolletta
  - energia-elettrica
  - simulatore-tariffario
  - programma-statico
  - html-js
  - migrazione-fedele
---

# Scopo

Programma statico a pagina singola (HTML con CSS e JavaScript inline, nessuna risorsa esterna) che simula il calcolo di una bolletta luce con tariffe configurabili dell'offerta Dolomiti Energia. A partire dalle letture del contatore per fascia oraria (F1, F2, F3) oppure da consumi manuali in kWh, calcola il saldo da pagare per un periodo di 1 o 2 mesi, includendo voci variabili al kWh, quote fisse, quota potenza, IVA e canone TV opzionale. Fornisce inoltre costi medi per kWh, una stima di CO₂ e funzioni di export/import su file e stampa/PDF.

È uno strumento personale di simulazione: non è un software ufficiale del fornitore e non effettua alcuna chiamata di rete. Il marchio è citato solo a fini descrittivi; non è presente una dicitura di non affiliazione (vedi Limiti noti). Dati sensibili e valori preimpostati nel sorgente (codice POD, letture del contatore, dati contrattuali, parametri tariffari, importo del canone e fattori di conversione) **non sono replicati in questo documento**: sono descritti solo genericamente. Gli unici valori numerici riportati appartengono all'esempio esplicitamente sintetico in «Dati, export e dipendenze» e non corrispondono ai valori reali del programma.

# Funzionalità

## Controlli in alto (barra azioni)

- **Mese / Bolletta**: campo di testo libero, usato nell'intestazione e per derivare il nome del file esportato.
- **1 MESE / 2 MESI**: pulsanti di selezione che impostano la durata del periodo (`impostaMesi`). In modalità 2 mesi: mostrano un secondo campo consumo e una barra «Totale kWh Periodo», cambiano le etichette («Consumo 1° Mese» / «Consumo 2° Mese») e l'etichetta del periodo nel riepilogo («1 MESE» / «2 MESI»); le quote fisse, la quota potenza e il canone TV vengono moltiplicati per il numero di mesi.
- **Canone TV**: casella di controllo che include/esclude il canone dal totale; il valore è calcolato come importo mensile preimpostato × numero di mesi, esente IVA (aggiunto dopo il calcolo dell'IVA). Lo stile del riquadro riflette lo stato della casella. L'importo preimpostato non è riportato in questo documento.
- **Azzera kWh**: svuota le sei letture e i due campi consumo, reimposta le etichette delle differenze a zero e porta il focus sulla prima lettura; non modifica i parametri tariffari né il campo mese.
- **Ripristina**: ripristina lo scenario preimpostato (letture, parametri tariffari, canone attivo, campo mese vuoto, periodo di 1 mese) e ricalcola dai valori delle letture; i valori ripristinati non sono riportati in questo documento.
- **Carica File**: apre il selettore file (campo nascosto che dichiara accettazione `.txt,.json,.csv`) per importare uno stato salvato.
- **Salva File**: esporta lo stato e il riepilogo in un file `.txt` (dettagli sotto).
- **Stampa / Salva PDF**: richiama `window.print()`; un foglio di stile `@media print` dedicato nasconde i pulsanti, semplifica il campo mese e forza la stampa dei colori del riepilogo e delle schede.

## Letture contatore e consumi

- Sei campi numerici per le letture (F1/F2/F3 del mese precedente e del mese in corso). A ogni modifica (`oninput`) la funzione `calcolaDaLetture` calcola la differenza per fascia con limitazione a zero (`Math.max(0, attuale − precedente)`), mostra il dettaglio «Differenza: F1 = … • F2 = … • F3 = …» e il totale, poi **sovrascrive il campo `kwh1`** con il totale e, in modalità 2 mesi, azzera `kwh2`.
- Campi consumo manuali in kWh: `kwh1` sempre visibile, `kwh2` solo in modalità 2 mesi; la modifica manuale ricalcola il riepilogo ma **non** aggiorna le letture né il dettaglio per fascia (i due meccanismi restano disallineati).
- Il riepilogo mostra un'etichetta «Consumi: … kWh» calcolata sui campi kWh effettivi.

## Parametri tariffari

I valori preimpostati dei parametri descritti in questa sezione sono presenti nel sorgente ma **non sono riportati in questo documento**.

- **Voci al kWh (€/kWh)**, sei campi: Energia (base+perdite), Dispacciamento, Quota Rete, Oneri ASOS, Oneri ARIM, Accisa. Una fascia riepilogativa mostra il totale della tariffa variabile (somma dei sei valori, formattato a 6 decimali).
- **Quote fisse e potenza**: Quota Fissa Energia (€/mese), Quota Fissa Rete (€/mese), Potenza Impegnata (kW), Tariffa Potenza (€/kW/mese), Aliquota IVA (%). Una fascia riepilogativa mostra il totale della quota fissa mensile (quote fisse + potenza × tariffa potenza).

## Calcoli del riepilogo (funzione `calcola`, eseguita a ogni input)

Sia `kwhTot = kwh1 + kwh2` (con `kwh2` conteggiato solo in modalità 2 mesi) e `n` il numero di mesi:

- **A. Spesa per consumi (variabile)**:
  - Vendita Energia + Dispacciamento = `kwhTot × (pEnergia + pDisp)`
  - Rete + Oneri di sistema (ASOS/ARIM) = `kwhTot × (pReteKwh + pAsos + pArim)`
  - Accisa = `kwhTot × pAccisa`
  - Subtotale consumi = somma delle tre voci.
- **B. Quote fisse e potenza (fisso)**:
  - Quote fisse = `(fEnergia + fRete) × n`
  - Quota potenza = `kwPotenza × pPotenza × n`
  - Subtotale fisse = somma delle due voci.
- **C. Imposte e canone**:
  - Imponibile IVA = A + B
  - IVA = `Math.round(imponibile × ivaPerc/100 × 100) / 100` (unico arrotondamento esplicito al centesimo; le altre voci sono solo formattate a 2 decimali in visualizzazione)
  - Totale bolletta luce = imponibile + IVA
  - Canone TV = `importoCanone × n` se attivo, altrimenti 0 (fuori IVA), con `importoCanone` preimpostato nel sorgente e non riportato qui
  - **Totale saldo da pagare** = totale luce + canone.
- **Metriche derivate**: costo medio/kWh = totale / kwhTot e costo medio «solo luce» = totale luce / kwhTot (entrambi a 3 decimali, 0 se kwhTot = 0); CO₂ = `kwhTot × fattoreCO2 / 1000` kg (1 decimale), con `fattoreCO2` in g/kWh preimpostato nel sorgente e non riportato qui; è mostrata con la dicitura «CO2 stimata risparmiata».
- Ogni riga del riepilogo mostra la formula testuale (es. «kWh × tariffa €», «n mesi × quota €/mese», «kW × tariffa € × n mesi»).

Formattazione: `toLocaleString("it-IT")` per le valute (2 decimali), la tariffa variabile (6 decimali), i costi medi (3 decimali) e la CO₂ (1 decimale); la lettura dei campi numerici accetta la virgola decimale (viene sostituita solo la prima occorrenza).

All'avvio della pagina viene eseguita `calcolaDaLetture()`, quindi il consumo iniziale deriva dalle letture preimpostate (non riportate qui).

# Input e output

**Input**

- Tutti i campi descritti sopra (testo del mese, selezione del periodo, casella del canone, 6 letture, 2 consumi in kWh, 6 parametri in €/kWh, 5 parametri fissi/IVA).
- File importati tramite «Carica File»: il lettore (`FileReader`, codifica UTF-8) cerca il marcatore `[DATI_APP_JSON]` e interpreta la riga successiva come JSON di stato; in alternativa prova a interpretare l'intero file come JSON diretto. In caso di fallimento di entrambi i tentativi mostra un avviso tramite `alert` («File non riconosciuto…»). Il selettore dichiara `.csv` tra i formati accettati, ma non esiste alcun parser CSV: di fatto sono supportati solo il `.txt` esportato dal programma e il JSON diretto.

**Output**

- Riepilogo calcolato in pagina (pannello «Riepilogo Calcolo» con saldo, gruppi A/B/C, metriche e fascia CO₂), aggiornato a ogni interazione.
- File esportato `.txt` (vedi sotto), scaricato tramite `Blob` e `URL.createObjectURL` con clic su un collegamento temporaneo.
- Stampa / salvataggio PDF tramite la stampa del browser con stile dedicato.

# Dati, export e dipendenze

**Stato e persistenza.** Lo stato risiede nei valori dei campi della pagina, nella variabile `mesiSelezionati` e in `localStorage` (chiavi `programmi_bolletta_dolomiti_state` e `programmi_bolletta_dolomiti_storico`). Salvataggio automatico con debounce 800 ms e ripristino all'avvio. L'export include lo stato completo con storico; l'import confronta il timestamp del file con quello locale e chiede conferma se il localStorage è più recente.
- **Sincronizzazione cloud (opzionale)**: tramite il modulo condiviso `assets/airtable-sync.js`, con login «Connetti con Google» (OAuth 2.0 PKCE su Airtable), indicatore di stato e pulsante di connessione nell'angolo in alto a destra. Ogni salvataggio locale viene inviato anche alla base Airtable `programmi-backup` (tabella `simulazioni`, campo `app` = questo programma); offline si salvano solo i dati locali in una coda di sincronizzazione, e al ritorno della connessione avviene la sincronizzazione bidirezionale per timestamp (push dei locali più recenti, pull dei remoti più recenti, applicati con l'evento `airtable:pull`).

**Export («Salva File»).** Genera un file di testo con: intestazione (titolo, riferimenti POD/offerta in chiaro, mese o «Non specificato», data e ora di salvataggio, durata del periodo), letture e differenze per fascia, subtotali A e B, imponibile, IVA, totale luce, canone, totale saldo, costi medi e CO₂ (testi già formattati, letti dal DOM), seguiti dal marcatore `[DATI_APP_JSON]` e dal JSON compatto dello stato (mese, mesi, canone, tutte le letture, i consumi e i parametri). Il nome del file è `calcolo_<mese>.txt`, dove `<mese>` è il contenuto del campo mese in minuscolo, con i caratteri fuori da `[a-z0-9àèéìòù_-]` sostituiti da `_`; se il mese è vuoto il nome è `calcolo_bolletta_luce.txt`.

**Import («Carica File»).** `applicaDatiStato` imposta solo le chiavi presenti nel JSON (`!== undefined`); il canone è convertito con `Boolean(d.canone)`; il periodo è impostato a 2 mesi solo se `d.mesi === 2`, altrimenti 1. Non sono presenti validazione di tipi/schema, ripristino dello stato precedente in caso di errore né gestore `reader.onerror`.

**Dipendenze e risorse esterne.** Nessuna: nessun CDN, font remoto, script o chiamata di rete. Sono usati solo font di sistema e API del browser (DOM, Blob, FileReader, `toLocaleString`). Requisito: un browser con JavaScript abilitato.

**Esempio sintetico (valori inventati, non reali).** A solo scopo illustrativo del funzionamento dei calcoli, si consideri un caso interamente inventato: mese «Esempio sintetico», periodo di 1 mese, canone TV disattivato; differenze di lettura F1 = 5, F2 = 10, F3 = 15 kWh, per un totale di 30 kWh; parametri sintetici pEnergia 0,10, pDisp 0,01, pReteKwh 0,02, pAsos 0,03, pArim 0,001, pAccisa 0,02 €/kWh; fEnergia 5 e fRete 2 €/mese; potenza 3 kW con tariffa potenza 1,5 €/kW/mese; IVA 10%. Risultato: vendita 3,30 €, rete e oneri 1,53 €, accisa 0,60 € (subtotale consumi 5,43 €); quote fisse 7,00 € e quota potenza 4,50 € (subtotale fisse 11,50 €); imponibile 16,93 €, IVA 1,69 €, totale 18,62 €; costo medio 0,621 €/kWh; tariffa variabile complessiva 0,181000 €/kWh (formattata a 6 decimali). Con quel mese il file esportato si chiamerebbe `calcolo_esempio_sintetico.txt`. **Questi valori sono inventati e non corrispondono ad alcun dato reale del programma.**

# Comportamento da preservare

Trattandosi di una migrazione fedele, vanno preservati senza modifiche:

- Il ricalcolo completo a ogni evento `input`/`change` e l'inizializzazione tramite `calcolaDaLetture()` all'avvio.
- La limitazione a zero delle differenze di lettura per fascia e la sovrascrittura di `kwh1` (e l'azzeramento di `kwh2` in modalità 2 mesi) a ogni modifica delle letture.
- La moltiplicazione per il numero di mesi applicata solo a quote fisse, quota potenza e canone (i consumi in kWh sono già totali di periodo).
- L'IVA come unico valore arrotondato esplicitamente al centesimo; canone TV esente IVA e aggiunto dopo il totale luce.
- Le formule di raggruppamento delle voci (vendita = energia + dispacciamento; rete = quota rete + ASOS + ARIM; accisa separata).
- Il formato di export testuale con marcatore `[DATI_APP_JSON]` in coda, la sanificazione del nome del file e il doppio percorso di import (marcatore + JSON diretto).
- Lo stile di stampa `@media print` (pulsanti nascosti, colori forzati sul riepilogo).
- I valori iniziali duplicati tra HTML, funzione di ripristino ed export (vedi Limiti noti per l'anomalia associata).

# Test di regressione

In questa migrazione **non sono stati eseguiti test**: la verifica locale di riferimento è data dai comandi seguenti, da eseguire nella directory del programma:

- `pnpm test`
- `pnpm run test:compare`

Scenari minimi da coprire con tali verifiche: scenario con i valori preimpostati (non riportati in questo documento); selezione 1/2 mesi (visibilità del secondo consumo, barra del totale, moltiplicazione delle quote fisse); canone TV attivo/disattivato; letture con valore attuale inferiore al precedente (differenza a zero); consumo manuale in kWh; ciclo completo export/import di un file `.txt` e import di JSON diretto; pulsanti «Azzera kWh» e «Ripristina»; stampa/PDF; nome del file esportato con mese contenente lettere accentate.

# Limiti noti

Anomalie preesistenti segnalate (dal TODO di migrazione e dalla lettura del sorgente), senza proporne correzioni in questa sede:

- **Ripristino incompleto**: la funzione di ripristino non azzera `kwh2`; dopo una simulazione a 2 mesi con `kwh2` valorizzato, il vecchio valore può riapparire passando nuovamente a 2 mesi.
- **Supporto CSV solo apparente**: il selettore file accetta `.csv`, ma sono supportati solo il `.txt` esportato e il JSON diretto; non esiste un parser CSV.
- **Import senza validazione**: tipi mancanti o errati nel JSON e la conversione `Boolean("false")` (che vale `true`) per il canone possono produire stati inattesi; mancanti anche ripristino dello stato in caso di errore e gestore `reader.onerror`.
- **CO₂**: il fattore di conversione preimpostato (in g/kWh, non riportato qui) è applicato ai kWh consumati con la dicitura «risparmiata», senza alcun valore di riferimento: il numero calcolato è una CO₂ associata ai consumi, non un risparmio.
- **Valori da verificare**: scenario preimpostato, importo del canone TV, IVA, tariffe e regole di arrotondamento (solo l'IVA è arrotondata esplicitamente; possibili differenze di centesimi tra voci formattate e totale) vanno verificati con una bolletta reale.
- **Letture non coerenti**: letture attuali inferiori alle precedenti producono differenza zero senza alcun avviso; l'azzeramento del contatore non è gestito.
- **Doppia fonte non sincronizzata per i consumi**: le letture sovrascrivono `kwh1`, ma la modifica manuale dei kWh non aggiorna letture né dettaglio per fascia, che possono risultare disallineati dall'etichetta dei consumi.
- **Valori iniziali duplicati** in tre punti (attributi HTML, funzione di ripristino, intestazione di export): modifiche future devono essere sincronizzate.
- **Dati sensibili e valori preimpostati**: POD, letture, dati contrattuali e parametri tariffari sono presenti nel sorgente e nell'intestazione del file esportato; vanno revisionati prima di ogni futura condivisione pubblica. In questo documento non sono replicati: compaiono solo descrizioni generiche e un esempio esplicitamente sintetico.
- **Verifiche aperte**: impaginazione di stampa, scaricamento di file con mesi accentati e comportamento su browser da dispositivi mobili; test completi su Chrome, Edge, Firefox e Safari (da desktop e da dispositivi mobili); revisione di privacy, marche e diciture di non affiliazione prima della pubblicazione; decisione aperta sull'introduzione di persistenza locale, oggi assente.
