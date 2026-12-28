# Directory Update Log


## 2026-12-28

- **Sincronizzazione Airtable**: aggiunto il modulo condiviso `assets/airtable-sync.js` con login OAuth 2.0 PKCE («Connetti con Google»), indicatore di stato e pulsante Connetti/Disconnetti nell'angolo in alto a destra. Doppia scrittura localStorage + Airtable (base `programmi-backup`, tabella `simulazioni`), coda offline con sincronizzazione automatica al ritorno della connessione e pull dello stato remoto più recente tramite l'evento `airtable:pull`. Dettagli per l'utente in `sincronizzazione.html`.
## 2026-12-27

## Header comune

- **Header omogeneo**: tutti i simulatori usano ora `assets/common-header.js` con link "Torna alla home", titolo, bottoni di programma organizzati e indicatore di connessione a destra con menu Connetti/Disconnetti (collegato a `sincronizzazione.html`).

- **Persistenza localStorage**: aggiunta persistenza automatica dello stato in `localStorage` (chiave `programmi_bolletta_dolomiti_state`) con debounce 800 ms e ripristino all'avvio. Aggiunto storico (ultimi 50 stati, chiave `programmi_bolletta_dolomiti_storico`). Export/import JSON con confronto timestamp: se il file importato è più vecchio del localStorage, viene chiesta conferma prima di sovrascrivere.
- **Creazione**: creato il bundle OKF v0.3 del calcolatore Dolomiti. Il documento `funzionalita.md` descrive controlli, formule, canone TV, export/import, stampa, comportamenti da preservare, test di regressione e limiti noti, senza duplicare dati personali.
