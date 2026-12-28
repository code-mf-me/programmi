---
type: Reference
title: "BYD Dolphin Surf — Pianificatore viaggio: funzionalità"
description: "Descrizione delle funzionalità, dei controlli, dei calcoli, degli input/output, delle dipendenze esterne e dei limiti noti del programma statico BYD Dolphin Surf — Pianificatore viaggio e soste EV."
resource: "https://code-mf-me.github.io/programmi/byd-viaggio/"
tags:
  - byd-dolphin-surf
  - ev
  - pianificatore-viaggio
  - ricarica-lfp
  - confronto-costi
  - programma-statico
---

# Scopo

Programma statico a pagina singola (HTML + CSS + JavaScript, senza alcuna compilazione) che stima, per una **BYD Dolphin Surf Comfort** con batteria Blade LFP da 43,2 kWh:

- il consumo reale e l'autonomia in funzione di percorso, stile di guida, carico, temperatura esterna e climatizzatore;
- il **piano di soste di ricarica tappa per tappa** (chilometro di fermata, SoC di arrivo/ripartenza, minuti di sosta, costo per sosta);
- i **tempi di ricarica** con una curva LFP semplificata a tre fasce di SoC;
- il **confronto economico** tra costo del viaggio elettrico e costo equivalente di un'auto a benzina, con risparmio netto.

Tutti i calcoli avvengono localmente nel browser: la logica applicativa non effettua chiamate di rete né trasmette dati.

# Funzionalità

## Controlli di input

La colonna sinistra è organizzata in cinque sezioni numerate:

1. **Distanza & Parametri Veicolo**
   - *Distanza Totale*: campo numerico (attributi HTML `min=5`, `max=2000`, valore iniziale 420 km) sincronizzato con uno slider (`min=10`, `max=1200`, `step=5`).
   - *Batteria Utile*: campo numerico in kWh (`min=20`, `max=120`, `step=0.1`, iniziale 43,2).
   - *Consumo Base (20 °C)*: campo numerico in kWh/100 km (`min=10`, `max=30`, `step=0.1`, iniziale 14,8).
2. **Strategia di Ricarica & Soste**
   - *Carica alla Partenza (da Casa)*: slider 15–100% (`step=1`, iniziale 100%) con indication del SoC e dei kWh equivalenti.
   - *Soglia Minima Fermata*: campo numerico 5–50% (iniziale 15%) — il pianificatore ferma il veicolo prima di scendere sotto questa soglia.
   - *Potenza Colonnina*: select con opzioni 65 kW (iniziale), 50 kW, 22 kW (etichettata «AC 11 kW») e 7,4 kW.
   - *Carica alla Ripartenza dalla Colonnina*: tre radio button — **Ottimale** (iniziale, «solo quanto serve»), **Fino all'80%**, **Manuale %**; in modalità Manuale compare uno slider per l'obiettivo di ricarica (30–100%, `step=5`, iniziale 85%).
3. **Temperatura & Climatizzatore**
   - *Temp. Esterna*: slider −10/+42 °C (`step=1`, iniziale 18 °C) con badge dinamico (Freddo Intenso / Fresco / Ottimale / Caldo-Afa) e nota testuale.
   - *Climatizzatore (PdC)*: radio Spento / **Eco** (iniziale) / Comfort, con potenza in kW ricalcolata in funzione della temperatura.
4. **Percorso, Modalità Guida & Carico**
   - *Tipologia Percorso*: radio Città (~35 km/h), Mista (~65 km/h), **Autostrada** (iniziale, ~112 km/h), Montagna (~48 km/h).
   - *Modalità Guida*: radio ECO (−6%), **Normale** (iniziale), SPORT (+10%).
   - *Carico Veicolo*: radio **1 persona** (iniziale), 2 persone (+3%), Pieno (+8%).
5. **Tariffe Ricarica & Auto Benzina Equivalente**
   - *Ricarica Casa*: €/kWh (iniziale 0,25); *Colonnina Sosta*: €/kWh (iniziale 0,65).
   - *Prezzo Benzina*: €/L (iniziale 1,78); *Consumo Benzina*: km/L (iniziale 16,5).

Pulsanti nell'intestazione: **Scheda BYD** (apre una modale con dati tecnici statici del veicolo), **Copia Piano Viaggio** (copia un report testuale negli appunti), **Reset** (ripristina tutti i valori predefiniti).

## Motore di calcolo

- **Fattore temperatura** sul consumo: sotto 20 °C `1 + (20 − T) × 0,0085`, con un ulteriore `|T| × 0,005` sotto 0 °C; sopra 25 °C `1 + (T − 25) × 0,004`; altrimenti 1.
- **Climatizzatore**: differenza rispetto a 21 °C abitacolo; se > 2 °C, potenze Eco/Comfort calcolate con coefficienti diversi per riscaldamento e raffrescamento (tetti 1,6 kW e 3,2 kW); altrimenti 0,15/0,35 kW. La quota HVAC sul consumo è `(kW / velocità media) × 100`.
- **Consumo efficace** = consumo base × fattore percorso (0,84 / 1,00 / 1,34 / 1,24) × fattore guida (0,94 / 1,00 / 1,10) × fattore carico (1,00 / 1,03 / 1,08) × fattore temperatura + quota HVAC. Da questo derivano autonomia al 100% (`capacità / consumo al km`) e tempo di guida (`distanza / velocità media del profilo`).
- **Algoritmo multi-sosta**: simulazione iterativa (al massimo 15 iterazioni) che calcola i km massimi raggiungibili prima della soglia minima, posiziona la sosta (mai oltre `distanza − 5` km), determina il SoC di ripartenza in base alla strategia scelta; è inoltre previsto un **rilancio forzato** a `arrivo + 15` punti se l'obiettivo risulta ≤ arrivo + 3. Se la prima partenza avviene già sotto la soglia, la soglia di arrivo sicura scende al 2%. Condizioni di «tratta impossibile» attivano un banner di avviso.
- **Tempi di ricarica LFP**: funzione `calculateLfpChargeMinutes` con tre fasce di SoC (0–80%, 80–90%, 90–100%) e fattori di potenza diversi per DC e AC; per le colonnine ≤ 22 kW la potenza efficace è il minimo tra la potenza della colonnina e 11 kW (limite del caricatore interno); potenza minima per fascia 3,5 kW; **4 minuti fissi** aggiunti per manovra/allaccio; risultato arrotondato ai minuti.
- **Costi**: energia netta prelevata da casa = `max(0, energia totale viaggio − energia imbarcata alle colonnine)`; costo casa + costo colonnine = costo EV totale; costo ogni 100 km; litri di benzina equivalenti = `distanza / km/L`; risparmio assoluto e percentuale con box verde (risparmio ≥ 0) o rosso (tariffa colonnina più cara della benzina).

## Interazioni e output

- **Ricalcolo automatico** a ogni evento `input`/`change` su tutti i controlli e al `DOMContentLoaded`.
- **Riepilogo prestazioni**: badge guida/totale, consumo medio, autonomia 100%, numero soste, tempo di ricarica complessivo.
- **Timeline tappa per tappa**: card Partenza (KM 0), una card per ogni sosta (km, SoC/kWh di arrivo e ripartenza, energia imbarcata, minuti, costo) e card Arrivo con stato colorato (verde = in sicurezza, ambra = sotto soglia, rosso = batteria esaurita).
- **Banner «tratta impossibile»** quando i parametri rendono il viaggio non fattibile.
- **Riepilogo economico**: righe energia da casa, ricariche alle colonnine, costo totale EV, costo benzina equivalente con litri, badge €/100 km, box risparmio netto.
- **Copia Piano Viaggio**: genera un report testuale (distanza, percorso, temperatura, consumo, partenza, soste, arrivo, costi, risparmio) e lo copia negli appunti tramite `document.execCommand('copy')`, con notifica **toast** di esito.
- **Reset**: ripristina i valori iniziali e mostra un toast di conferma.
- **Modale Scheda BYD**: tabella statica con batteria, autonomia WLTP, potenza di ricarica DC/AC e gestione termica.

# Input e output

## Input

Tutti i controlli elencati in [Controlli di input](#controlli-di-input): campi numerici, slider, select e gruppi di radio button. Nessuno richiede dati personali.

## Output

Solo output a schermo (badge, card, tabelle, modale, toast) e il report testuale copiato negli appunti. Nessun file viene generato o scaricato.

## Valori iniziali (scenario di riferimento)

Valori predefiniti all'apertura (e dopo Reset), non relativi a dati personali: 420 km, percorso Autostrada, modalità Normale, 1 persona, 18 °C, climatizzatore Eco, partenza al 100%, soglia minima 15%, colonnina 65 kW, strategia Ottimale (obiettivo manuale 85%), tariffa casa 0,25 €/kWh, tariffa colonnina 0,65 €/kWh, benzina 1,78 €/L con consumo 16,5 km/L, batteria 43,2 kWh, consumo base 14,8 kWh/100 km.

# Dati, export e dipendenze

- **Dati trattati**: nessuno dato personale, nessun POD, nessuna lettura di contatori; solo parametri tecnici e tariffari inseriti dall'utente, mantenuti esclusivamente in memoria.
- **Persistenza**: `localStorage` con chiave `programmi_byd_viaggio_state` (stato corrente con timestamp) e `programmi_byd_viaggio_storico` (array degli ultimi 50 stati con report). Salvataggio automatico con debounce 800 ms dopo ogni modifica; ripristino all'avvio se presente.
- **Sincronizzazione cloud (opzionale)**: tramite il modulo condiviso `assets/airtable-sync.js`, con login «Connetti con Google» (OAuth 2.0 PKCE su Airtable), indicatore di stato e pulsante di connessione nell'angolo in alto a destra. Ogni salvataggio locale viene inviato anche alla base Airtable `programmi-backup` (tabella `simulazioni`, campo `app` = questo programma); offline si salvano solo i dati locali in una coda di sincronizzazione, e al ritorno della connessione avviene la sincronizzazione bidirezionale per timestamp (push dei locali più recenti, pull dei remoti più recenti, applicati con l'evento `airtable:pull`).
- **Export/import**: oltre alla copia negli appunti del report, è ora disponibile **Esporta JSON** (stato corrente + storico, nome `byd_viaggio_backup_<data>.json`) e **Importa JSON** con confronto timestamp: se il file è più vecchio del localStorage, viene chiesta conferma prima di sovrascrivere.
- **Risorse esterne** (caricate via CDN al caricamento della pagina):
  - Tailwind CSS da `cdn.tailwindcss.com` (script, versione non fissata) con configurazione inline del tema;
  - Google Fonts: font Inter e JetBrains Mono;
  - Font Awesome 6.5.1 da `cdnjs.cloudflare.com`.
  Senza accesso a queste risorse la pagina perde stile e icone; la logica di calcolo resta locale.

# Comportamento da preservare

In una migrazione fedele vanno preservati:

- tutte le **costanti e formule** di calcolo (fattori percorso/guida/carico, coefficienti temperatura e HVAC, fasce e fattori della curva LFP, limite AC 11 kW, minimo 3,5 kW per fascia, 4 minuti fissi di sosta, tetto di 15 iterazioni);
- la **logica di pianificazione delle soste**, inclusi soglia sicura 2% in partenza sotto soglia, sosta mai oltre `distanza − 5` km, strategie Ottimale/80%/Manuale e rilancio forzato `arrivo + 15`;
- la **sincronizzazione** tra campo numerico e slider della distanza e le limitazioni applicate nel JavaScript;
- i **valori predefiniti** elencati nella sezione sui valori iniziali e il comportamento del pulsante Reset;
- il **formato del report testuale** copiato negli appunti e la gestione del toast;
- gli **stati cromatici** della card di arrivo e del box risparmio;
- il contenuto statico della modale «Scheda BYD».

# Test di regressione

Per verificare il programma e confrontarlo con l'originale, eseguire dalla radice del progetto:

```sh
pnpm test
pnpm run test:compare
```

Casi da coprire: ricalcolo a ogni input; sincronizzazione distanza input/slider; ciascuna strategia di ricarica; comparsa del banner «tratta impossibile»; stati della card di arrivo; copia del report e reset; scenario con i valori iniziali elencati sopra. Si segnala che i valori segnaposto statici presenti nel markup HTML dei riepiloghi vengono sovrascritti dal JavaScript al caricamento: il confronto tra markup e output ricalcolato è parte della verifica.

# Limiti noti

Anomalie e limiti pertinenti rilevati nel sorgente (segnalati senza proporne correzioni in questa migrazione; molti sono già tracciati nel TODO di progetto):

- L'opzione di colonnina etichettata **«AC 11 kW» ha valore 22** nel select, ma nel calcolo la potenza viene limitata a 11 kW.
- **Limiti non allineati** tra attributi HTML e limitazioni JavaScript: distanza (input 5–2000, slider 10–1200, limitazione JS 1–2000), soglia minima (input max 50, limitazione JS 60), capacità (input min 20, limitazione JS 15), consumo base (input min 10, limitazione JS 8).
- Le strategie **«Fino all'80%» e Manuale possono essere sovrascritte** dal rilancio forzato ad `arrivo + 15`.
- **Titolo, etichette e report testuale restano fissi a «43.2 kWh»** anche quando l'utente cambia la capacità della batteria.
- Nel codice un commento cita «15 km» ma la condizione effettiva è `< 10` km; il limite di 15 iterazioni funge anche da tetto massimo alle soste simulabili.
- **Esito della copia non verificato**: `execCommand('copy')` non viene controllato nel valore di ritorno, quindi il toast può indicare successo anche se la copia fallisce.
- Il badge **«Freddo Intenso»** e la nota che inizia con **«Sottozero»** compaiono per T ≤ 2 °C, non solo sotto 0 °C.
- **Ipotesi economiche semplificate**: perdite di ricarica, costi fissi di sessione, abbonamenti e pedaggi non sono inclusi.
- **Nessuna simulazione di mappe, colonnine reali, traffico o meteo**; le soste sono posizioni chilometriche teoriche.
- Dipendenze **CDN non tutte con versione fissata e senza SRI**; in assenza di rete la pagina perde stile e icone.
- **Nessuna persistenza** dello stato al ricaricamento.
- I **valori segnaposto statici** nei riepiloghi del markup (es. consumo, autonomia, numero soste, costi) **non coincidono con il ricalcolo JavaScript** a parità di input iniziali: il markup viene correttamente sovrascritto al `DOMContentLoaded`, ma il disallineamento è da tenere presente nei confronti di regressione.
