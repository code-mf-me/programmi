# Directory Update Log


## 2026-12-28

- **Sincronizzazione Airtable**: aggiunto il modulo condiviso `assets/airtable-sync.js` con login OAuth 2.0 PKCE («Connetti con Google»), indicatore di stato e pulsante Connetti/Disconnetti nell'angolo in alto a destra. Doppia scrittura localStorage + Airtable (base `programmi-backup`, tabella `simulazioni`), coda offline con sincronizzazione automatica al ritorno della connessione e pull dello stato remoto più recente tramite l'evento `airtable:pull`. Dettagli per l'utente in `sincronizzazione.html`.
## 2026-12-27

## Header comune

- **Header omogeneo**: tutti i simulatori usano ora `assets/common-header.js` con link "Torna alla home", titolo, bottoni di programma organizzati e indicatore di connessione a destra con menu Connetti/Disconnetti (collegato a `sincronizzazione.html`).

- **Persistenza localStorage**: aggiunta persistenza automatica dello stato in `localStorage` (chiave `programmi_finanziamento_capitale_state`) con debounce 800 ms e ripristino all'avvio. Aggiunto storico (ultimi 50 stati, chiave `programmi_finanziamento_capitale_storico`). Nuovi pulsanti "Esporta JSON" e "Importa JSON": l'export include stato corrente e storico; l'import confronta il timestamp del file con quello locale e chiede conferma se il localStorage è più recente.
- **Creazione**: creato il bundle OKF v0.3 del simulatore dal capitale alla rata. Il documento `funzionalita.md` descrive controlli, formule, piano TAN, export CSV, stampa, comportamenti da preservare, test di regressione e limiti noti.
