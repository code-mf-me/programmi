# Programmi

Sito statico con una home generale e una directory autonoma per ciascun programma. Il sito non richiede build o backend; **pnpm** gestisce soltanto le dipendenze e i test locali.

## Struttura

```text
index.html                       Home con i collegamenti
sincronizzazione.html           Pagina informativa sulla sincronizzazione Airtable
airtable-callback.html          Callback OAuth 2.0 per Airtable
assets/home.css                 Stile della sola home
assets/airtable-sync.js         Modulo condiviso di sincronizzazione Airtable
package.json                    Script e dipendenze di test
pnpm-lock.yaml                  Versioni bloccate da pnpm
playwright.config.mjs           Configurazione dei test browser
byd-viaggio/
├── index.html
└── documentazione/
    ├── index.md
    ├── funzionalita.md
    └── log.md
finanziamento-capitale/         Stessa struttura
finanziamento-rata/             Stessa struttura
bolletta-eni/                   Stessa struttura
bolletta-dolomiti/              Stessa struttura
tests/                          Server, controlli statici e test Playwright
TODO.md                         Anomalie preesistenti e possibili evoluzioni
originali/                      Sorgenti locali, esclusi da Git
```

## Requisiti locali

- Node.js 20 o successiva; le verifiche sono state eseguite con Node.js `v26.15.1`.
- pnpm `12.31.0`, dichiarato anche in `package.json`.
- Chromium per Playwright.
- La cartella locale `originali/`, soltanto per il confronto diretto con le versioni iniziali. Non è tracciata e non è necessaria per i controlli statici o per i test basati sui valori attesi.

Installazione delle dipendenze e del browser:

```bash
pnpm install
pnpm exec playwright install chromium
```

Su questo computer Node.js e pnpm sono installati solo nell'utente. Se il comando non viene trovato, eseguire prima:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

## Comandi

| Comando | Funzione |
|---|---|
| `pnpm run serve` | Serve il sito su <http://127.0.0.1:4173/programmi/> e le baseline su `/baseline/` |
| `pnpm test` | Esegue controlli statici, test browser e confronti con gli originali |
| `pnpm run test:static` | Verifica hash, home, configurazione pnpm e bundle OKF |
| `pnpm run test:browser` | Verifica i valori attesi e le funzionalità delle pagine pubblicate locali |
| `pnpm run test:compare` | Confronta originale e versione attuale; richiede `originali/` |

Se `originali/` manca, i confronti diretti vengono saltati con un messaggio esplicito; gli altri test proseguono. I test BYD richiedono accesso alle CDN Tailwind, Google Fonts e Font Awesome già usate dal programma.

## Sincronizzazione cloud via Airtable

Dal 2026-12-28 ogni simulatore include un modulo condiviso `assets/airtable-sync.js` che aggiunge, nell'angolo in alto a destra, un indicatore di stato (`Online — non connesso`, `Connesso e sincronizzato`, `Sincronizzazione in corso…`, `Offline — salvataggio solo locale`) e un pulsante «Connetti con Google» / «Disconnetti».

- **OAuth 2.0 con PKCE (S256)**, solo frontend: il login è gestito da Airtable, il `code_verifier` resta in `sessionStorage`, i token in `localStorage` e nessun client secret è incluso nel codice. Il callback avviene su `airtable-callback.html`. Scope minimi: `data.records:read`, `data.records:write`, `schema.bases:read`. L'integrazione è registrata con redirect URI `https://code-mf-me.github.io/programmi/airtable-callback.html` e Client ID pubblico `314da212-270b-4848-b049-427b4d078dc3`, precompilato nel modulo e soprascrivibile dalla pagina `sincronizzazione.html`.
- **Struttura dati**: la base personale `programmi-backup` con la tabella `simulazioni` (campi `app`, `timestamp`, `stato`, `storico`, `versione` = 2, `dispositivo`). L'ID della base viene rilevato automaticamente via `meta/bases` oppure configurabile dalla pagina `sincronizzazione.html`, dove si può impostare anche il Client ID dell'integrazione.
- **Doppia scrittura**: il `localStorage` resta sempre attivo; se collegati, i salvataggi vanno anche ad Airtable (record per app, aggiorno via `PATCH`).
- **Fallback offline**: senza connessione o token i dati restano in `localStorage` con una coda di sincronizzazione; al ritorno della connessione la sincronizzazione confronta i timestamp e allinea locale e remoto (push dei locali più recenti, pull dei remoti, applicati alle pagine tramite l'evento `airtable:pull`).
- **Token scaduto**: su 401 il modulo prova il refresh token e in caso di esito negativo riporta lo stato a non connesso.
- **Privacy**: la base vive nell'account Airtable dell'utente; nessun dato passa per server del sito.

La pagina `sincronizzazione.html` (collegata dalla home e dall'indicatore) spiega requisiti, passi, vantaggi, privacy, gestione offline e revoca dell'accesso.

## Documentazione OKF

Ogni programma contiene un bundle **Open Knowledge Format v0.3** nella directory `documentazione/`:

- `index.md`: metadati del bundle e indice;
- `funzionalita.md`: concetto `Reference` con scopo, controlli, calcoli, input/output, export/import, dipendenze, comportamenti da preservare, test e limiti noti;
- `log.md`: registro delle modifiche con date ISO 8601.

I file usano Markdown e frontmatter YAML secondo <https://okf.md/>. I test locali controllano metadati, file riservati, date e collegamenti interni ai bundle.

## Criteri di migrazione

| Programma | Sorgente | Migrazione |
|---|---|---|
| BYD viaggio | `originali/BYD viaggio 2.html` | Copia byte per byte; CDN invariate |
| Finanziamento da capitale | `originali/prog. Finanz..html` | Copia byte per byte |
| Finanziamento da rata | `originali/calcolo imp da ata.html` | Copia byte per byte |
| Bolletta Eni | File locale con titolo `Simulatore Bolletta Eni Plenitude` | Estratto solo il documento HTML dal contenitore Python; CSS e JS invariati |
| Bolletta Dolomiti | File locale con titolo `Dolomiti Energia — Calcolo Bollette Luce` | Copia byte per byte |

Gli originali non vengono modificati e `originali/` è presente in `.gitignore`. Sono esclusi anche i principali file esportati dai simulatori, per evitare di pubblicare dati personali per errore.

La migrazione è volutamente fedele: formule, valori iniziali, esportazione/importazione e comportamento delle interfacce non sono stati corretti. Le anomalie rilevate sono documentate in `TODO.md`.

## Verifiche eseguite

- Quattro copie sono identiche byte per byte ai sorgenti; per Eni il documento servito corrisponde esattamente alla porzione HTML estratta dall'originale.
- Gli hash dei programmi sono controllati a ogni esecuzione dei test statici.
- Al 2026-12-27 sono stati superati **93 test locali**: 10 controlli statici e 83 test funzionali o confronti con gli originali. Sono coperti calcoli, controlli, slider, reset, CSV, JSON, TXT, importazione, stampa simulata e comportamenti limite.
- I test e la documentazione delle bollette usano scenari sintetici; POD, letture e valori contrattuali reali non sono duplicati nei nuovi file.
- La home iniziale pubblicata e tutte le pagine rispondono HTTP 200 su GitHub Pages.

Per ripetere l'intera verifica:

```bash
pnpm test
```

## GitHub Pages

Pages è attivo all'URL <https://code-mf-me.github.io/programmi/>, con sorgente dal branch `main`, directory radice `/` e senza build.

La versione iniziale è pubblicata. Gli aggiornamenti su pnpm, test e documentazione OKF sono attualmente **solo locali** e richiedono un nuovo commit e push prima di essere visibili online.

## Documentazione

- `TODO.md` elenca le anomalie preesistenti e le modifiche funzionali che si potrebbero valutare separatamente.
- I programmi conservano il proprio HTML, CSS e JavaScript autonomi; non sono stati incorporati nella home per evitare conflitti di stili, ID e script globali.
