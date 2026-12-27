# Programmi

Sito statico con una home generale e una directory autonoma per ciascun programma. Il sito non richiede build o backend; **pnpm** gestisce soltanto le dipendenze e i test locali.

## Struttura

```text
index.html                       Home con i collegamenti
assets/home.css                 Stile della sola home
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
