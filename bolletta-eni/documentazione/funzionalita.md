---
type: Reference
title: "Simulatore bolletta Eni Plenitude — funzionalità"
description: "Descrizione funzionale del programma statico Simulatore bolletta Eni Plenitude (slug: bolletta-eni): scopo, controlli, calcoli, input/output, export/import JSON, stampa, comportamento da preservare, test di regressione e limiti noti."
resource: "https://code-mf-me.github.io/programmi/bolletta-eni/"
tags:
  - bolletta
  - energia-elettrica
  - simulatore
  - eni-plenitude
  - fasce-f1-f2-f3
  - export-json
  - stampa-pdf
---

# Scopo

Programma statico a pagina singola (HTML con CSS e JavaScript incorporati) che simula il totale di una bolletta elettrica Eni Plenitude con offerta a prezzo fisso. A partire dalle letture del contatore nelle fasce F1/F2/F3 e da parametri tariffari accorpati in 5 celle modificabili (A–E), calcola in tempo reale il saldo della bolletta e la scomposizione della spesa, in modalità bimestre (2 mesi) o mensile (1 mese). Una seconda pagina, statica, documenta come le voci analitiche del PDF di origine sono state accorpate nelle 5 celle.

Il file sorgente assegnato è uno script Python che incorpora il documento HTML in una stringa e lo scrive su disco: la presente documentazione descrive l'app HTML statica risultante, che è il programma pubblicato all'URL in `resource`.

Questo documento è anonimizzato: nessuna lettura del contatore, nessun periodo, importo o parametro contrattuale esatto di bollette reali è qui riportato. I valori iniziali preimpostati nell'app derivano da dati reali e sono solo citati genericamente; gli unici valori numerici presenti sono quelli dell'**esempio esplicitamente sintetico** (con tariffe inventate) nella sezione [Calcoli](#calcoli).

# Funzionalità

## Intestazione e azioni

- Titolo statico con sottotitolo che indica offerta, potenza impegnata e aliquota IVA di riferimento (valori non qui riportati).
- Campo di testo libero **Mese / Periodo**: non partecipa ai calcoli; viene usato solo come etichetta e per generare il nome del file in esportazione.
- Pulsanti (esclusi dalla stampa tramite la classe `no-print`):
  - **Salva File** — esporta lo stato in un file JSON (vedi [Dati, export e dipendenze](#dati-export-e-dipendenze)).
  - **Carica File** — apre un selettore di file (accetta `.json`) e importa uno stato esportato.
  - **Ripristina Dati PDF** — ripristina tutti i valori iniziali preimpostati e imposta la modalità 2 mesi; non modifica il campo Mese / Periodo.
  - **Azzera kWh** — copia le letture precedenti nelle letture in corso (azzerando le differenze), azzera i campi kWh e ricalcola.
  - **Stampa / Salva PDF** — richiama `window.print()`.

## Durata bolletta

Due pulsanti a stato (**2 Mesi (Bimestre)**, attivo all'avvio, e **1 Mese (Mensile)**) commutano la modalità:

- cambiano lo stile attivo/inattivo dei pulsanti;
- mostrano/nascondono i due blocchi di input dei consumi (2 campi kWh per il bimestre oppure 1 campo kWh singolo più il selettore del profilo di dispacciamento);
- aggiornano l'etichetta del riquadro consumi («Consumi Bimestrali» / «Consumo Mensile») e l'indicatore dei mesi nel pannello saldo («2 Mesi» / «1 Mese»);
- il numero di mesi influenza il calcolo di quota fissa e quota potenza.

## Letture contatore (6 celle)

Due riquadri (mese precedente e mese in corso), ciascuno con tre input numerici per le fasce **F1, F2, F3**. A ogni evento `input`/`change` su uno qualsiasi dei sei campi:

- l'indicatore **Δ fasce** mostra le differenze per fascia, ciascuna limitata inferiormente a zero (`max(0, attuale − precedente)`), formattate secondo le convenzioni `it-IT` con al massimo 2 decimali;
- il campo kWh singolo viene impostato alla somma delle tre differenze;
- i kWh dei due mesi vengono sempre ricalcolati: esiste un **caso speciale codificato** per una specifica configurazione di letture predefinita nell'app, che imposta valori prefissati per i due mesi; in tutti gli altri casi il totale viene diviso approssimativamente a metà (metà arrotondata per difetto sul mese 1, resto sul mese 2 con al massimo 2 decimali). In modalità 1 mese questi due campi restano nascosti e non influenzano il calcolo;
- viene infine richiamato il ricalcolo completo.

## Consumi (kWh)

- Modalità 2 mesi: due input numerici (**Mese 1**, **Mese 2**) con etichette statiche che indicano due mesi convenzionali.
- Modalità 1 mese: un input numerico (**Consumo Mensile**) e un selettore **Profilo Dispacciamento** con tre opzioni (profilo del secondo mese, del primo mese, media dei due; le etichette riportano valori tariffa preimpostati, testo statico).
- I valori kWh negativi inseriti manualmente sono limitati a zero nel calcolo (`max(0, …)`); i valori non numerici sono trattati come 0.

## Parametri tariffari accorpati (celle A–E, tutte modificabili)

- **Cella A — Vendita Energia (€/kWh)**: dispacciamento mese 1, dispacciamento mese 2, tariffa «energia + perdite», sconto domiciliazione. Il prezzo energia per mese è `tariffa energia − sconto domiciliazione + dispacciamento del mese`.
- **Cella B — Rete & Oneri Variabili (€/kWh)**: tariffa unica che accorpa trasporto, distribuzione, misura e oneri generali variabili; mostra l'importo calcolato del periodo.
- **Cella C — Quota Fissa Mensile (€/mese)**: somma della quota fissa di vendita e della quota fissa di rete/oneri; mostra l'importo del periodo (`quota × numero mesi`).
- **Cella D — Quota Potenza**: potenza impegnata (kW) e tariffa (€/kW/mese); importo del periodo = `kW × mesi × tariffa`.
- **Cella E — Imposte**: accisa (€/kWh) e aliquota IVA (%); mostra accise e IVA calcolate.

Ogni modifica a uno di questi campi (eventi `input`/`change`) attiva il ricalcolo immediato di tutti gli output.

## Calcoli

Siano `k1`, `k2` i kWh dei due mesi (modalità 2 mesi) o `k` il kWh singolo (modalità 1 mese), `kwhTot` il totale:

1. **Vendita energia**: in modalità 2 mesi `k1·p1 + k2·p2` con `p1`, `p2` prezzi energia dei due mesi (cella A); in modalità 1 mese `k·p` con `p` calcolato sul dispacciamento scelto dal selettore (predefinito il secondo mese; in alternativa il primo mese o la media dei due).
2. **Rete e oneri variabili**: `kwhTot × tariffa rete` (cella B).
3. **Subtotale quota consumi**: vendita energia + rete variabili.
4. **Quota fissa**: quota mensile × numero mesi (cella C).
5. **Quota potenza**: kW × numero mesi × tariffa potenza (cella D).
6. **Imponibile fornitura**: subtotale consumi + quota fissa + quota potenza.
7. **Accise erariali**: `kwhTot × accisa` (cella E).
8. **Imponibile IVA**: imponibile fornitura + accise.
9. **IVA**: imponibile IVA × aliquota / 100.
10. **Totale bolletta (saldo)**: imponibile IVA + IVA.
11. **Costo medio finito**: totale / kwhTot, con 4 decimali; se i kWh sono zero mostra «— (0 kWh)».

Nessun arrotondamento intermedio: i calcoli usano piena precisione in virgola mobile; solo in visualizzazione gli importi sono formattati a 2 decimali (convenzioni `it-IT` con simbolo €).

### Esempio sintetico (valori inventati)

Tutti i valori che seguono sono inventati e servono solo a illustrare le formule; non riconducono a alcuna bolletta reale.

- Differenze di fascia: Δ F1 = 10, Δ F2 = 20, Δ F3 = 30 → totale 60 kWh.
- Consumi inseriti manualmente: mese 1 = 25 kWh, mese 2 = 35 kWh (totale 60 kWh; la ripartizione automatica generica di 60 kWh sarebbe invece 30/30).
- Tariffe inventate: energia+perdite 0,10 €/kWh; dispacciamento 0,01 €/kWh (mese 1) e 0,02 €/kWh (mese 2); sconto domiciliazione 0,001 €/kWh; rete e oneri variabili 0,03 €/kWh; quota fissa 10 €/mese; potenza 3 kW; tariffa potenza 1,5 €/kW/mese; accisa 0,02 €/kWh; IVA 10%.

In modalità 2 mesi:

1. prezzo energia: mese 1 = 0,10 − 0,001 + 0,01 = **0,109 €/kWh**; mese 2 = 0,10 − 0,001 + 0,02 = **0,119 €/kWh**;
2. vendita energia = 25 × 0,109 + 35 × 0,119 = 2,725 + 4,165 = **6,89 €**;
3. rete variabili = 60 × 0,03 = **1,80 €**; subtotale consumi = **8,69 €**;
4. quota fissa = 10 × 2 = **20,00 €**; quota potenza = 3 × 2 × 1,5 = **9,00 €**;
5. imponibile fornitura = 8,69 + 20,00 + 9,00 = **37,69 €**;
6. accise = 60 × 0,02 = **1,20 €**; imponibile IVA = 37,69 + 1,20 = **38,89 €**;
7. IVA = 38,89 × 10% = 3,889 € (visualizzata **3,89 €**); totale = 38,89 + 3,889 = 42,779 € (visualizzato **42,78 €**);
8. costo medio finito = 42,779 / 60 ≈ **0,7130 €/kWh**.

In modalità 1 mese con 60 kWh e profilo «media» (dispacciamento = (0,01 + 0,02) / 2 = 0,015 €/kWh; prezzo energia = 0,10 − 0,001 + 0,015 = 0,114 €/kWh): vendita energia = 60 × 0,114 = 6,84 €; subtotale consumi = 8,64 €; quota fissa = 10,00 €; quota potenza = 4,50 €; imponibile fornitura = 23,14 €; imponibile IVA = 24,34 €; IVA = 2,434 €; totale = 26,774 € (visualizzato **26,77 €**); costo medio finito ≈ 0,4462 €/kWh.

## Output visualizzati

- Indicatore **Totale kWh** nel riquadro consumi e indicatore **Δ fasce** nel riquadro contatori.
- Pannello **Saldo**: totale bolletta in evidenza, costo medio finito €/kWh, indicatore dei mesi.
- Importi calcolati nelle celle B, C, D, E.
- Sezione **Scomposizione Spesa** con 9 righe (vendita energia, rete variabili, subtotale consumi, quota fissa, quota potenza, imponibile fornitura, accise, imponibile IVA, IVA) e riquadro finale con **Totale Bolletta** e nota «Periodo: N Mesi · X kWh».
- **Pagina 2** statica: un riquadro introduttivo e 5 riquadri che spiegano l'accorpamento delle voci del PDF nelle celle A–E, con valori di esempio fissi nella pagina (non collegati allo stato).

## Stampa

Foglio di stile dedicato alla stampa: pagina A4 con orientamento ritratto e margine di 5 mm; la pagina 1 è ridotta con `zoom: 0.56`, la pagina 2 inizia su una nuova pagina (`page-break-before: always`) con `zoom: 0.85`; i controlli interattivi (classe `no-print`) sono nascosti; i colori sono forzati in stampa (`print-color-adjust: exact`).

# Input e output

**Input**

- Campo di testo Mese / Periodo (libero).
- 6 input numerici per le letture F1/F2/F3 del mese precedente e di quello in corso.
- 2 input numerici kWh (mese 1, mese 2) oppure 1 input kWh singolo + selettore del profilo di dispacciamento (3 opzioni), a seconda della modalità.
- 10 input numerici tariffari: dispacciamento mese 1 e 2, energia+perdite, sconto domiciliazione, tariffa rete+oneri variabili, quota fissa mensile, potenza kW, tariffa potenza, accisa €/kWh, aliquota IVA %.
- Scelta della modalità periodo (2 mesi / 1 mese) e dei 5 pulsanti azione.
- File JSON in importazione.

**Output**

- Tutti i valori ricalcolati elencati in [Output visualizzati](#output-visualizzati), aggiornati a ogni evento `input`/`change`.
- File JSON esportato (scaricamento nel browser).
- Stampa / PDF su 2 pagine A4.
- Messaggio di errore (`alert`) se il file importato non è un JSON valido.

# Dati, export e dipendenze

- **Dipendenze esterne**: nessuna. CSS e JavaScript sono incorporati nel documento; nessuna CDN, nessun font, immagine o chiamata di rete: sono usati solo font di sistema. Il programma funziona interamente offline nel browser.
- **Persistenza**: `localStorage` con chiave `programmi_bolletta_eni_state` (stato corrente con timestamp) e `programmi_bolletta_eni_storico` (array degli ultimi 50 stati). Salvataggio automatico con debounce 800 ms; ripristino all'avvio. L'export JSON (versione 2) include anche lo storico; l'import confronta il timestamp del file con quello locale e chiede conferma se il localStorage è più recente.
- **Sincronizzazione cloud (opzionale)**: tramite il modulo condiviso `assets/airtable-sync.js`, con login «Connetti con Google» (OAuth 2.0 PKCE su Airtable), indicatore di stato e pulsante di connessione nell'angolo in alto a destra. Ogni salvataggio locale viene inviato anche alla base Airtable `programmi-backup` (tabella `simulazioni`, campo `app` = questo programma); offline si salvano solo i dati locali in una coda di sincronizzazione, e al ritorno della connessione avviene la sincronizzazione bidirezionale per timestamp (push dei locali più recenti, pull dei remoti più recenti, applicati con l'evento `airtable:pull`).
- **Export (Salva File)**: genera un JSON con campi `app` (`simulatore_bolletta_plenitude`), `version` (1), `savedAt` (data ISO 8601), `mesi` (numero), `meseCorrente`, `contatori` (6 letture), `consumi` (kWh mese 1, mese 2, singolo, profilo dispacciamento) e `tariffe` (10 parametri). I valori dei campi sono salvati come stringhe (contenuto testuale degli input). Il nome file è `bolletta_plenitude_<slug>.json`, dove lo slug deriva dal campo Mese / Periodo (testo in minuscolo, caratteri non `[a-z0-9_-]` sostituiti da `_`); in assenza di slug, il nome usa la data ISO del giorno. Lo scaricamento avviene tramite `Blob` e Object URL, rilasciato dopo il clic.
- **Import (Carica File)**: lettura con `FileReader.readAsText` e `JSON.parse`; i campi presenti nel file vengono ripristinati negli input (solo se non `undefined`), poi vengono aggiornati l'indicatore delle differenze di fascia e la modalità periodo (`mesi === 1` → 1 mese, qualsiasi altro valore → 2 mesi); i kWh non vengono ricalcolati dalle letture importate. In caso di errore di parsing compare un `alert` e il selettore file viene azzerato; non è prevista validazione di `app`, `version`, tipi o schema, né ripristino dello stato precedente in caso di errore, né gestore `reader.onerror`.
- **Risorse esterne**: nessuna risorsa esterna effettiva; le uniche interazioni con l'esterno sono lo scaricamento e il caricamento del file JSON (avviati dall'utente) e la stampa di sistema.

# Comportamento da preservare

- Ricalcolo sincrono completo a ogni evento `input` e `change` su contatori, consumi e parametri tariffari; calcolo iniziale all'apertura con i valori iniziali preimpostati.
- Differenze di fascia e kWh manuali limitati inferiormente a zero, senza messaggi di errore; la funzione `num` restituisce 0 se il valore non è numerico.
- Caso speciale di ripartizione dei kWh nei due mesi per la configurazione di letture predefinita; ripartizione generica a metà negli altri casi, in entrambe le modalità (in modalità 1 mese i due campi sono nascosti e irrilevanti).
- In modalità 1 mese il profilo di dispacciamento predefinito è quello del secondo mese; l'opzione «media» usa la media aritmetica dei due dispacciamenti.
- Quota fissa e quota potenza scalano con il numero di mesi (1 o 2); accise e quote variabili scalano con i kWh.
- Nessun arrotondamento nei calcoli intermedi; formattazione `it-IT` a 2 decimali con € per gli importi, 4 decimali per il costo medio, massimo 2 decimali per kWh e delta.
- Costo medio mostrato come «— (0 kWh)» quando il totale kWh è zero.
- **Ripristina Dati PDF**: riporta tutti i campi ai valori iniziali preimpostati (contatori, indicatore delle differenze, kWh, profilo, tariffe) e imposta la modalità 2 mesi, lasciando invariato il campo Mese / Periodo.
- **Azzera kWh**: uguaglia le letture in corso a quelle precedenti, azzera l'indicatore delle differenze e i campi kWh, ricalcola.
- Export JSON con struttura e denominazione dei file descritte sopra; import che ripristina solo i campi presenti e interpreta `mesi === 1` come 1 mese, ogni altro valore come 2 mesi.
- Impaginazione di stampa A4 su due pagine con fattori di `zoom` differenziati e controlli `no-print` nascosti.
- Pagina 2 puramente statica, indipendente dallo stato della simulazione.

# Test di regressione

La verifica locale del programma avviene con i comandi:

```sh
pnpm test
pnpm run test:compare
```

In questa sede non si dichiara l'esecuzione di alcun test: i comandi indicati sono il riferimento per la verifica locale. I comportamenti chiave da coprire in regressione sono:

- totale e scomposizione coerenti con i valori iniziali preimpostati e con l'esempio sintetico documentato in [Calcoli](#calcoli), in entrambe le modalità (2 mesi e 1 mese) e con ciascuna opzione del profilo di dispacciamento;
- modifica delle letture contatore: indicatore Δ fasce, aggiornamento dei kWh (caso speciale e ripartizione generica) e ricalcolo;
- limitazione a zero di delta fasce e kWh negativi;
- commutazioni di periodo e pulsanti di ripristino e azzeramento con i comportamenti descritti;
- ciclo completo export → import JSON (campi, modalità, nome file con e senza slug);
- import di JSON non valido (messaggio di errore senza blocco dell'applicazione);
- risultato della stampa su due pagine A4.

# Limiti noti

Anomalie e limiti preesistenti, segnalati senza proporne correzioni in questa migrazione (riferimento: `TODO.md`, sezione «Bolletta Eni»):

- **Pagina 2 non riconciliata con i calcoli**: è statica e con i valori iniziali alcuni importi differiscono da quelli calcolati dal JavaScript, incluso il totale (valore statico contro valore calcolato, con scostamento di pochi centesimi).
- **Regola di arrotondamento non verificata**: non è stato accertato con la bolletta originale quale regola di arrotondamento sia autoritativa prima di modificare le formule.
- **Caso speciale codificato**: la ripartizione prefissata dei kWh per una specifica configurazione di letture e la divisione generica approssimativa a metà del bimestre sono comportamenti da chiarire.
- **Pagina 2 statica o dinamica**: è aperta la decisione se debba restare una fotografia statica o aggiornarsi con consumi e tariffe simulati.
- **Etichette statiche**: i riferimenti ai mesi nei campi kWh e i valori nelle opzioni del selettore di dispacciamento non si aggiornano quando cambiano i parametri.
- **Ripristina Dati PDF parziale**: non cancella il campo Mese / Periodo, che viene conservato.
- **Import JSON non validato**: mancano controlli su `app`, `version`, tipi e schema; in caso di errore non viene ripristinato lo stato precedente e manca il gestore `reader.onerror`.
- **Letture e coerenza dei dati**: le letture attuali inferiori alle precedenti producono delta azzerati silenziosamente; non è gestita la casistica dell'azzeramento del contatore né la coerenza tra kWh inseriti manualmente e indicatore dei contatori.
- **Nessuna persistenza automatica**: quando la pagina viene ricaricata si perdono le modifiche non esportate.
- **Stampa da verificare**: l'impaginazione A4 con la proprietà CSS `zoom`, le due pagine e la pagina 2 statica vanno verificate su tutti i browser supportati.
- **Dati preimpostati sensibili**: derivano da una bolletta reale e vanno revisionati prima di qualsiasi futura condivisione pubblica; in questo documento non sono riprodotti (gli unici valori numerici sono quelli dell'esempio sintetico dichiarato in [Calcoli](#calcoli)).
- **Campo Mese / Periodo fuori dai calcoli**: non incide sui calcoli né sulla nota di periodo del riepilogo (che usa solo numero di mesi e kWh); è usato solo come etichetta libera e per il nome del file esportato.
