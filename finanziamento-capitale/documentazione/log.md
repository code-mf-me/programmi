# Directory Update Log

## 2026-12-27

- **Persistenza localStorage**: aggiunta persistenza automatica dello stato in `localStorage` (chiave `programmi_finanziamento_capitale_state`) con debounce 800 ms e ripristino all'avvio. Aggiunto storico (ultimi 50 stati, chiave `programmi_finanziamento_capitale_storico`). Nuovi pulsanti "Esporta JSON" e "Importa JSON": l'export include stato corrente e storico; l'import confronta il timestamp del file con quello locale e chiede conferma se il localStorage è più recente.
- **Creazione**: creato il bundle OKF v0.3 del simulatore dal capitale alla rata. Il documento `funzionalita.md` descrive controlli, formule, piano TAN, export CSV, stampa, comportamenti da preservare, test di regressione e limiti noti.
