# Programmi

Sito statico con una home generale e una directory autonoma per ciascun programma. Non richiede build, package manager o backend.

## Struttura

```text
index.html                         Home con i collegamenti
assets/home.css                   Stile della sola home
byd-viaggio/index.html
finanziamento-capitale/index.html
finanziamento-rata/index.html
bolletta-eni/index.html
bolletta-dolomiti/index.html
TODO.md                           Anomalie preesistenti e possibili evoluzioni
originali/                        Sorgenti locali, esclusi da Git
```

## Criteri di migrazione

| Programma | Sorgente | Migrazione |
|---|---|---|
| BYD viaggio | `originali/BYD viaggio 2.html` | Copia byte per byte; CDN invariate |
| Finanziamento da capitale | `originali/prog. Finanz..html` | Copia byte per byte |
| Finanziamento da rata | `originali/calcolo imp da ata.html` | Copia byte per byte |
| Bolletta Eni | `originali/Nora Bollette OK.html` | Estratto solo il documento HTML dal contenitore Python; CSS e JS invariati |
| Bolletta Dolomiti | `originali/Tino dolomiti 2.html` | Copia byte per byte |

Gli originali non vengono modificati e `originali/` è presente in `.gitignore`. Sono esclusi anche i principali file esportati dai simulatori, per evitare di pubblicare dati personali per errore.

La migrazione è volutamente fedele: formule, valori iniziali, esportazione/importazione e comportamento delle interfacce non sono stati corretti. Le anomalie rilevate sono documentate in `TODO.md`.

## Anteprima locale

Dalla radice del progetto:

```bash
python3 -m http.server 8000
```

Aprire <http://localhost:8000/>. È preferibile usare il server HTTP invece di `file://`, perché i collegamenti relativi e i download dei browser vanno verificati nel contesto reale di pubblicazione.

Tutti i collegamenti della home sono relativi e non iniziano con `/`: funzionano quindi anche nel sito di progetto GitHub Pages sotto il prefisso `/programmi/`.

## GitHub Pages

La pubblicazione non è ancora stata eseguita. La configurazione prevista è:

- sorgente: branch `main`, directory radice `/`;
- URL atteso: `https://code-mf-me.github.io/programmi/`;
- nessun passaggio di build.

Prima del push e dell'attivazione di Pages servono l'autorizzazione esplicita e una verifica della visibilità del repository e dei dati preimpostati nei calcolatori di bollette.

## Verifiche eseguite

- Quattro copie sono identiche byte per byte ai sorgenti; per Eni il documento servito corrisponde esattamente alla porzione HTML estratta dall'originale.
- I cinque collegamenti della home, il foglio di stile e tutte le pagine rispondono HTTP 200 anche simulando il prefisso `/programmi/` di GitHub Pages.
- Gli hash degli originali sono invariati e `originali/` non risulta tracciato.

I test interattivi cross-browser su calcoli, download, upload e stampa restano elencati in `TODO.md`.

## Documentazione

- `TODO.md` elenca le anomalie preesistenti e le modifiche funzionali che si potrebbero valutare separatamente.
- I programmi conservano il proprio HTML, CSS e JavaScript autonomi; non sono stati incorporati nella home per evitare conflitti di stili, ID e script globali.
