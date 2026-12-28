# TODO — anomalie preesistenti e possibili evoluzioni

Questo file documenta ciò che **non** è stato cambiato durante la migrazione fedele. Le correzioni funzionali richiedono una decisione separata e test di regressione dedicati.

## Trasversale

- [x] Collegamento «Torna alla home» in ogni programma: dal 2026-12-27 tutti i simulatori usano un header comune (`assets/common-header.js`) con link Home, titolo, bottoni organizzati e indicatore di connessione a destra con menu Connetti/Disconnetti.
- [ ] Eseguire test completi su Chrome, Edge, Firefox e Safari, desktop e mobile, inclusi download, upload e stampa.
- [ ] Verificare l'accessibilità: etichette degli slider, navigazione da tastiera, focus, contrasti e annunci dinamici.
- [x] Decidere se introdurre persistenza locale dei dati; dal 2026-12-27 tutti i programmi salvano automaticamente lo stato in `localStorage` con storico ed export/import JSON con confronto timestamp.
- [x] Implementata la sincronizzazione cloud opzionale via Airtable (feature #4): modulo condiviso `assets/airtable-sync.js`, login OAuth 2.0 PKCE «Connetti con Google», doppia scrittura `localStorage` + Airtable, coda offline con sync bidirezionale al ritorno della connessione, pagina informativa `sincronizzazione.html` e callback `airtable-callback.html`. Dal 2026-12-28 l'integrazione Airtable è registrata (redirect URI `https://code-mf-me.github.io/programmi/airtable-callback.html`) e il Client ID `314da212-270b-4848-b049-427b4d078dc3` è precompilato nel modulo e nella pagina di callback; resta configurabile per override dalla pagina di sincronizzazione.
- [ ] Valutare redirect dai vecchi URL, se esistono segnalibri o collegamenti esterni.
- [ ] Revisionare privacy, marche e diciture di non affiliazione prima di una pubblicazione pubblica.
- [ ] Valutare un disclaimer più specifico per simulazioni finanziarie, tariffarie e di ricarica EV.

## BYD — `byd-viaggio/`

- [ ] Fissare le versioni CDN e valutare SRI; in alternativa, ospitare localmente Tailwind, font e Font Awesome per ridurre le dipendenze esterne.
- [ ] Allineare l'opzione etichettata «AC 11 kW», il cui valore è `22` ma viene limitato a 11 kW nel calcolo.
- [ ] Allineare i limiti di campi numerici e slider, oggi diversi per distanza e altri parametri.
- [ ] Chiarire perché le strategie «Fino all'80%» e manuale possono essere sovrascritte dal rilancio forzato a `arrivo + 15`.
- [ ] Rendere dinamici titolo e report quando cambia la capacità della batteria; oggi resta il riferimento a 43,2 kWh.
- [ ] Verificare il limite di 15 iterazioni/soste e allineare il commento «15 km» alla condizione effettiva `<10`.
- [ ] Controllare il risultato di `execCommand('copy')`: attualmente il messaggio temporaneo può indicare successo anche se la copia fallisce.
- [ ] Valutare se il report copiato deve includere avvisi, strategia, climatizzatore e dettagli tariffari.
- [ ] Correggere l'etichetta «Sottozero» se deve comparire solo sotto 0 °C e non per tutta la fascia fino a 2 °C.
- [ ] Documentare o rivedere le ipotesi economiche: perdite di carica, costi fissi di sessione, abbonamenti e pedaggi non sono inclusi.
- [ ] Solo come nuova funzionalità: mappe, colonnine reali, traffico e meteo non sono attualmente simulati.

## Finanziamento da capitale — `finanziamento-capitale/`

- [ ] Chiarire se il TAEG deve restare un tasso nominale diviso per 12 oppure essere calcolato come tasso effettivo dai flussi di cassa.
- [ ] Separare eventualmente istruttoria, incasso rata, bolli e altri costi invece di derivare le «spese» dalla differenza tra TAN e TAEG.
- [ ] Uniformare limiti e step di input numerici e slider; decidere come gestire valori oltre il massimo.
- [ ] Correggere la base della barra quando TAEG < TAN, così da evitare percentuali o confronti su basi diverse.
- [ ] Valutare se l'export CSV deve includere parametri, riepiloghi e piano TAEG; oggi esporta solo il piano TAN.
- [ ] Valutare BOM UTF-8 per Excel e rilascio dell'Object URL dopo il download.
- [ ] Verificare arrotondamenti tra KPI, righe della tabella e CSV.

## Finanziamento da rata — `finanziamento-rata/`

- [ ] Applicare le stesse decisioni su TAEG effettivo, costi separati, limiti input/slider ed export del programma da capitale.
- [ ] Allineare la dicitura «Composizione di ogni rata versata» al calcolo, che è aggregato sull'intero finanziamento.
- [ ] Gestire in modo esplicito TAEG = 0 e TAEG < TAN nella barra e nell'avviso.
- [ ] Verificare prestazioni e usabilità con 360 rate e ricalcolo a ogni evento `input`.
- [ ] Controllare arrotondamenti dell'ultima rata e differenze di centesimi tra tabella, KPI e CSV.
- [ ] Valutare BOM UTF-8 e rilascio dell'Object URL dopo il download.

## Bolletta Eni — `bolletta-eni/`

- [ ] Riconciliare la pagina 2 statica con i valori calcolati dal JavaScript: con i valori iniziali alcuni importi differiscono, incluso il totale statico contro quello calcolato, con scostamento di pochi centesimi.
- [ ] Verificare con la bolletta originale quale regola di arrotondamento sia autoritativa prima di modificare le formule.
- [ ] Chiarire il caso speciale codificato direttamente che ripartisce i kWh nei due mesi e la divisione generica approssimativa a metà del bimestre.
- [ ] Decidere se la pagina 2 deve restare una fotografia statica oppure aggiornarsi con consumi e tariffe simulati.
- [ ] Aggiornare eventualmente le etichette dei mesi e le tariffe nelle opzioni del select quando cambiano i parametri.
- [ ] Chiarire se «Ripristina Dati PDF» deve cancellare anche il campo mese/periodo, oggi conservato.
- [ ] Aggiungere validazione di `app`, `version`, tipi e schema nei JSON importati, ripristino dello stato precedente in caso di errore e gestore `reader.onerror`.
- [ ] Valutare la gestione di letture negative, azzeramento del contatore e coerenza tra kWh manuali e badge dei contatori.
- [ ] Verificare la stampa A4 con `zoom`, due pagine e pagina 2 statica su tutti i browser supportati.
- [ ] Evitare la duplicazione dei dati preimpostati in documentazione e test, usando esempi sintetici.

## Bolletta Dolomiti — `bolletta-dolomiti/`

- [ ] Correggere il ripristino: dopo una simulazione a 2 mesi con `kwh2` valorizzato, il vecchio valore può riapparire passando nuovamente a 2 mesi.
- [ ] Implementare un vero parser CSV oppure rimuovere `.csv` dal selettore; attualmente sono supportati il formato `.txt` esportato e JSON diretto.
- [ ] Validare il JSON importato: tipi mancanti o errati e `Boolean("false")` possono produrre stati inattesi.
- [ ] Chiarire il fattore CO₂ usato nel codice e la dicitura «risparmiata»: il codice calcola una CO₂ associata ai kWh consumati, senza un valore di riferimento.
- [ ] Verificare scenario tariffario iniziale, canone TV, IVA, tariffe e regole di arrotondamento con una bolletta reale.
- [ ] Valutare la gestione dell'azzeramento del contatore e avvisi per letture attuali inferiori alle precedenti.
- [ ] Sincronizzare eventuali modifiche ai valori iniziali duplicati tra HTML, funzione di ripristino ed esportazione.
- [ ] Verificare layout di stampa, download con mesi accentati e comportamento su browser mobile.
- [ ] Evitare la duplicazione di POD, letture e dati contrattuali in documentazione e test, usando esempi sintetici.
