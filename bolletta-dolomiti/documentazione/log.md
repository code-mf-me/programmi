# Directory Update Log

## 2026-12-27

- **Persistenza localStorage**: aggiunta persistenza automatica dello stato in `localStorage` (chiave `programmi_bolletta_dolomiti_state`) con debounce 800 ms e ripristino all'avvio. Aggiunto storico (ultimi 50 stati, chiave `programmi_bolletta_dolomiti_storico`). Export/import JSON con confronto timestamp: se il file importato è più vecchio del localStorage, viene chiesta conferma prima di sovrascrivere.
- **Creazione**: creato il bundle OKF v0.3 del calcolatore Dolomiti. Il documento `funzionalita.md` descrive controlli, formule, canone TV, export/import, stampa, comportamenti da preservare, test di regressione e limiti noti, senza duplicare dati personali.
