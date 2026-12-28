---
type: Reference
title: "Simulatore finanziamento TAN & TAEG — funzionalità"
description: "Descrizione delle funzionalità del programma statico Simulatore Finanziamento TAN & TAEG: parametri di input, calcoli TAN/TAEG, piano di ammortamento, export CSV, stampa, comportamento da preservare e limiti noti."
resource: "https://code-mf-me.github.io/programmi/finanziamento-capitale/"
tags:
  - finanziamento
  - TAN
  - TAEG
  - piano-di-ammortamento
  - simulatore
  - programma-statico
---

# Scopo

Il programma è una pagina statica autonoma (un unico file HTML con CSS e JavaScript inline, nessuna risorsa esterna) che simula un finanziamento a tasso fisso con ammortamento alla francese. Confronta due sviluppi dello stesso capitale:

- **TAN** (Tasso Annuo Nominale): rata, interessi puri e saldo totale calcolati sul tasso nominale;
- **TAEG** (Tasso Annuo Effettivo Globale): rata equivalente, interessi + costi accessori e saldo totale complessivo.

Mostra i risultati in tre righe di indicatori (KPI), una barra grafica della composizione del saldo da restituire e il piano di ammortamento rata per rata (sviluppato sul TAN), con esportazione CSV e stampa/salvataggio PDF.

# Funzionalità

## Controlli di input (sezione «1. Imposta i Dati»)

Quattro parametri, ciascuno con campo numerico e cursore (slider) sincronizzati:

| Parametro | Campo numerico | Slider | Valore iniziale |
|---|---|---|---|
| Importo finanziato | `min=500`, `max=200000`, `step=100` | `min=1000`, `max=100000`, `step=500` | 15.000 € |
| Durata (rate) | `min=1`, `max=360`, `step=1` | `min=6`, `max=120`, `step=6` | 48 mesi |
| TAN (%) | `min=0`, `max=40`, `step=0.05` | `min=0`, `max=20`, `step=0.1` | 6,00 |
| TAEG (%) | `min=0`, `max=50`, `step=0.05` | `min=0`, `max=25`, `step=0.1` | 6,95 |

Interazioni:

- Ogni evento `input` su un campo numerico ricalcola l'intera pagina (`aggiornaTutto`).
- Ogni evento `input` su uno slider copia il valore dello slider nel campo numerico corrispondente e ricalcola; il valore del campo numerico viene invece riportato sullo slider con limitazione al massimo dello slider (`Math.min`: 100.000 per l'importo, 120 per i mesi, 20 per il TAN, 25 per il TAEG).
- Etichetta della durata in anni/mesi (es. «4 anni», «2 anni e 6 mesi») aggiornata a ogni ricalcolo.
- Avviso visibile (`avviso-tassi`) quando `TAEG < TAN` e `TAEG > 0`: «il TAEG è inferiore al TAN. Di norma il TAEG è uguale o superiore perché include le spese accessorie».

## Calcoli

- **Rata** (`calcolaRata`): formula dell'ammortamento alla francese con tasso mensile `i = (tasso/100)/12`, `rata = capitale · i / (1 - (1+i)^-mesi)`. Casi speciali: `mesi <= 0` → 0; `tasso <= 0` → `capitale / mesi`.
- **Piano TAN**: per ogni rata `r` da 1 a `mesi`, quota interessi = residuo · tasso mensile TAN, quota capitale = rata TAN − quota interessi; all'ultima rata la quota capitale è impostata pari al residuo, la rata è ricalcolata come quota capitale + quota interessi e il residuo azzerato; negli altri casi il residuo è `Math.max(0, residuo − quota capitale)`. Gli interessi TAN sono accumulati sui valori non arrotondati; `saldoTan = importo + interessiTan`.
- **Sviluppo TAEG**: la stessa formula della rata è applicata al TAEG come tasso nominale diviso per 12; `saldoTaeg = rataTaeg · mesi`; `interessiECostiTaeg = Math.max(0, saldoTaeg − importo)`; `speseExtraTaeg = Math.max(0, saldoTaeg − saldoTan)`.
- **Barra di ripartizione**: base = `Math.max(saldoTaeg, saldoTan, 1)`; percentuali di capitale, interessi TAN e spese TAEG sulla base; etichette nei segmenti mostrate solo sopra soglie (capitale ≥ 12%, interessi ≥ 8%, spese ≥ 6%); legenda con percentuali a una cifra decimale; testo «Costo globale prestito» pari a interessiECostiTaeg.

## Output (sezione «2. Risultati in Evidenza»)

- **Riga 1 • TAN**: rata mensile TAN (con indicazione «N rate (durata)»), interessi TAN, saldo totale TAN (capitale + interessi).
- **Riga 2 • TAEG**: rata effettiva TAEG, interessi e costi TAEG, saldo totale TAEG.
- **Riga 3 • Riepilogo**: capitale iniziale finanziato, spese TAEG (differenza vs TAN, descritte come istruttoria, incasso rata, bolli/polizze).
- Barra impilata «Composizione del saldo totale da restituire» con legenda Capitale / Interessi TAN / Spese TAEG.
- Valori formattati in locale `it-IT` con due decimali e simbolo €.

## Piano di ammortamento (sezione «3.»)

Tabella scorrevole (altezza max 500 px, intestazione sticky, cioè sempre visibile in cima allo scorrimento) con colonne: Rata, Importo Rata, Quota Capitale, Quota Interessi, Capitale Residuo. Il piano mostrato è quello **TAN**. Le righe di fine anno (`r % 12 === 0` e non ultima rata) sono evidenziate con classe `year-end`.

## Esportazione e stampa

- **Esporta Excel (CSV)** (`esportaCSV`): genera un file `piano_ammortamento.csv` con separatore `;`, intestazione `Rata;Importo Rata;Quota Capitale;Quota Interessi;Capitale Residuo`, decimali con virgola (due cifre), scaricato tramite Blob `text/csv;charset=utf-8` e Object URL. Esporta solo il piano TAN, senza parametri né riepiloghi né piano TAEG; nessun BOM UTF-8; l'Object URL non viene rilasciato dopo lo scaricamento.
- **Stampa / Salva PDF**: `window.print()` con foglio di stile `@media print` dedicato (nasconde pulsanti e slider, espande la tabella, stile in bianco e nero).

# Input e output

**Input**: i quattro parametri sopra elencati (campi numerici + slider). Lettura con `parseFloat`/`parseInt` e limiti inferiori (`importo ≥ 0`, `mesi ≥ 1`, `tan ≥ 0`, `taeg ≥ 0`); valori non numerici cadono a 0 (1 per i mesi). I mesi sono interpretati come interi (`parseInt`).

**Output**:

- KPI numerici nelle tre righe (rata, interessi, saldi, capitale, spese) e percentuali della barra;
- tabella del piano di ammortamento TAN (fino a 360 righe);
- file CSV `piano_ammortamento.csv` (solo piano TAN);
- stampa/PDF della pagina tramite il browser.

Valori iniziali (scenario dimostrativo, non dati personali): importo 15.000 €, durata 48 mesi (4 anni), TAN 6,00%, TAEG 6,95%. Valori di riferimento derivati dalle formule del sorgente: rata TAN ≈ 352,28 €, interessi TAN ≈ 1.909,22 €, saldo TAN ≈ 16.909,22 €, rata TAEG ≈ 358,85 €, saldo TAEG ≈ 17.224,60 €, interessi e costi TAEG ≈ 2.224,60 €, spese TAEG ≈ 315,38 €.

# Dati, export e dipendenze

- **Persistenza**: `localStorage` con chiave `programmi_finanziamento_capitale_state` (stato corrente con timestamp) e `programmi_finanziamento_capitale_storico` (array degli ultimi 50 stati con timestamp). Salvataggio automatico con debounce di 800 ms dopo ogni modifica. Al caricamento, lo stato viene ripristinato se presente.
- **Sincronizzazione cloud (opzionale)**: tramite il modulo condiviso `assets/airtable-sync.js`, con login «Connetti con Google» (OAuth 2.0 PKCE su Airtable), indicatore di stato e pulsante di connessione nell'angolo in alto a destra. Ogni salvataggio locale viene inviato anche alla base Airtable `programmi-backup` (tabella `simulazioni`, campo `app` = questo programma); offline si salvano solo i dati locali in una coda di sincronizzazione, e al ritorno della connessione avviene la sincronizzazione bidirezionale per timestamp (push dei locali più recenti, pull dei remoti più recenti, applicati con l'evento `airtable:pull`).
- **Importazione**: file JSON con stato corrente e storico. Se il file importato ha un timestamp precedente a quello in `localStorage`, viene chiesta conferma prima di sovrascrivere.
- **Esportazione**: CSV del piano TAN (come prima) e JSON completo (`statoCorrente` + `storico`) con nome `finanziamento_capitale_backup_<data>.json`.
- **Dipendenze e risorse esterne**: nessuna. Nessun CDN, font esterno, immagine, chiamata di rete o libreria: la pagina è completamente autosufficiente e funziona offline.
- **Dati personali**: il programma non tratta dati personali; i valori iniziali sono uno scenario dimostrativo.

# Comportamento da preservare

In una migrazione fedele vanno preservati:

1. La formula della rata alla francese con i casi speciali (tasso ≤ 0 → capitale/mesi; mesi ≤ 0 → 0) e il tasso mensile nominale `(tasso/100)/12` sia per TAN sia per TAEG.
2. La logica dell'ultima rata (quota capitale = residuo, rata ricalcolata, residuo a zero) e la limitazione del residuo a zero con `Math.max(0, ...)`.
3. L'accumulo degli interessi TAN su valori non arrotondati e `saldoTan = importo + interessiTan`; `saldoTaeg = rataTaeg · mesi`; le formule `Math.max(0, ...)` per interessi/costi TAEG e spese extra.
4. La condizione dell'avviso TAEG < TAN (`taeg < tan && taeg > 0`).
5. La sincronizzazione slider → campo numerico e la limitazione campo → slider con `Math.min` ai massimi dello slider.
6. La base della barra `Math.max(saldoTaeg, saldoTan, 1)` e le soglie di visibilità delle etichette (12/8/6).
7. La formattazione `it-IT` a due decimali con € nei KPI e nella tabella; la virgola decimale e il separatore `;` nel CSV; il nome file `piano_ammortamento.csv`.
8. L'evidenziazione delle righe di fine anno e l'intestazione sticky della tabella.
9. I valori iniziali: 15.000 €, 48 mesi, TAN 6,00, TAEG 6,95.
10. Il ricalcolo completo a ogni evento `input` e la persistenza automatica in `localStorage` con ripristino all'avvio.

# Test di regressione

Verifica locale con i comandi del progetto:

```sh
pnpm test
pnpm run test:compare
```

Il confronto diretto con l'originale richiede la cartella locale `originali/`.

Casi da coprire:

- **Scenario iniziale**: 15.000 € / 48 mesi / TAN 6,00 / TAEG 6,95; risultati attesi pari ai valori di riferimento elencati in «Input e output» (rata TAN ≈ 352,28 € ecc.).
- **TAN = 0**: rata = capitale/mesi, interessi nulli, saldo TAN = capitale.
- **TAEG < TAN**: comparsa dell'avviso; comportamento di barra e KPI da verificare in questo caso.
- **TAEG = 0**: assenza dell'avviso (condizione `taeg > 0`), rata TAEG = capitale/mesi.
- **Ultima rata**: quota capitale pari al residuo e residuo finale a zero; coerenza tra tabella, KPI e CSV.
- **Limiti input**: valori oltre i massimi dei slider (es. importo > 100.000, mesi > 120) e limite inferiore dei campi.
- **CSV**: intestazione, separatore `;`, virgola decimale, numero di righe pari ai mesi, nome file.
- **Stampa**: regole `@media print` (slider e pulsanti nascosti, tabella espansa).
- **Confronto con l'originale**: `pnpm run test:compare` per il confronto con la versione originale del programma.

# Limiti noti

Anomalie pertinenti rilevate (documentate anche in `/home/tino/git/programmi/TODO.md`), segnalate senza proporne correzioni in questa migrazione:

- Il TAEG è trattato come un tasso nominale diviso per 12 nella stessa formula del TAN, non come tasso effettivo calcolato dai flussi di cassa.
- Le «spese TAEG» sono derivate dalla differenza tra saldo TAEG e saldo TAN, non da voci di costo separate (istruttoria, incasso rata, bolli, polizze).
- Limiti e step dei campi numerici differiscono da quelli degli slider (es. importo 500–200.000 vs 1.000–100.000; mesi 1–360 vs 6–120; TAN 0–40 vs 0–20; TAEG 0–50 vs 0–25); i valori oltre il massimo dello slider non sono rappresentati sul cursore e un movimento dello slider sovrascrive il campo numerico.
- La base della barra di ripartizione (`max(saldoTaeg, saldoTan, 1)`) può produrre percentuali o confronti su basi diverse quando TAEG < TAN.
- L'esportazione CSV include solo il piano TAN: mancano parametri, riepiloghi e piano TAEG; manca il BOM UTF-8 (rilevante per Excel) e l'Object URL non viene rilasciato dopo lo scaricamento.
- Da verificare la coerenza degli arrotondamenti tra KPI, righe della tabella e CSV: i calcoli usano valori non arrotondati, KPI e tabella formattano con `toLocaleString('it-IT')` mentre il CSV usa `toFixed(2)`, con possibile differenza di un centesimo.
- I mesi sono letti con `parseInt`: eventuali decimali inseriti nel campo numerico sono troncati.
- Ricalcolo completo a ogni evento `input` con fino a 360 righe di tabella: prestazioni e usabilità da verificare con durate elevate.
