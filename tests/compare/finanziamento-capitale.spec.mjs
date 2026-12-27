// Confronto tra la versione originale (servita da baselinePath) e quella attuale
// (servita da currentPath) di «Simulatore Finanziamento TAN & TAEG», usando due
// pagine distinte e applicando a entrambe le STESSE modifiche.
// Le anomalie preesistenti non vengono corrette né nascoste: gli output devono
// essere identici prima/dopo.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { baselinePath, currentPath, hasOriginals } from '../config.mjs';

const SLUG = 'finanziamento-capitale';

// Senza i file locali in originali/ il server non può servire la baseline.
test.skip(!hasOriginals, 'Richiede i file locali in originali/');

// Raccoglie gli errori JavaScript della pagina: il test fallisce se l'array non è vuoto.
function raccogliErroriPagina(page) {
  const errori = [];
  page.on('pageerror', errore => errori.push(errore.message));
  return errori;
}

// Apre la versione attuale nella page del fixture e quella originale in una nuova page.
async function apriEntrambeLeVersioni(page, context) {
  const erroriAttuale = raccogliErroriPagina(page);
  const originale = await context.newPage();
  const erroriOriginale = raccogliErroriPagina(originale);
  await page.goto(currentPath(SLUG));
  await originale.goto(baselinePath(SLUG));
  return { attuale: page, originale, erroriAttuale, erroriOriginale };
}

// Muove uno slider come farebbe l'utente: imposta il valore e scatena l'evento input.
async function impostaSlider(page, selettore, valore) {
  await page.locator(selettore).evaluate((elemento, v) => {
    elemento.value = v;
    elemento.dispatchEvent(new Event('input', { bubbles: true }));
  }, String(valore));
}

// Legge tutti gli output osservabili della pagina per il confronto.
async function leggiStato(page) {
  const testo = async selettore => {
    const valore = await page.locator(selettore).textContent();
    return valore === null ? null : valore.trim();
  };
  const larghezza = selettore =>
    page.locator(selettore).evaluate(elemento => elemento.style.width);
  return {
    titolo: await page.title(),
    h1: await testo('h1'),
    ingressi: {
      importo: await page.locator('#importo').inputValue(),
      mesi: await page.locator('#mesi').inputValue(),
      tan: await page.locator('#tan').inputValue(),
      taeg: await page.locator('#taeg').inputValue(),
      rangeImporto: await page.locator('#range-importo').inputValue(),
      rangeMesi: await page.locator('#range-mesi').inputValue(),
      rangeTan: await page.locator('#range-tan').inputValue(),
      rangeTaeg: await page.locator('#range-taeg').inputValue()
    },
    anniLabel: await testo('#anni-label'),
    avvisoVisibile: await page.locator('#avviso-tassi').isVisible(),
    kpi: {
      rataTan: await testo('#res-rata-tan'),
      numRate: await testo('#res-num-rate-1'),
      interessiTan: await testo('#res-interessi-tan'),
      saldoTan: await testo('#res-saldo-tan'),
      rataTaeg: await testo('#res-rata-taeg'),
      interessiTaeg: await testo('#res-interessi-taeg'),
      saldoTaeg: await testo('#res-saldo-taeg'),
      capitale: await testo('#res-capitale'),
      speseTaeg: await testo('#res-spese-taeg')
    },
    barra: {
      larghezzaCap: await larghezza('#bar-cap'),
      larghezzaInt: await larghezza('#bar-int'),
      larghezzaSpese: await larghezza('#bar-spese'),
      testoCap: await testo('#bar-cap'),
      testoInt: await testo('#bar-int'),
      testoSpese: await testo('#bar-spese'),
      legendaCap: await testo('#leg-cap'),
      legendaInt: await testo('#leg-int'),
      legendaSpese: await testo('#leg-spese'),
      incidenza: await testo('#incidenza-totale')
    },
    tabella: await page.locator('#corpo-tabella tr').evaluateAll(righe =>
      righe.map(riga => ({
        classe: riga.className,
        celle: Array.from(riga.cells).map(cella => cella.textContent.trim())
      }))
    )
  };
}

// Scarica il CSV del piano e lo legge dal percorso temporaneo, senza scrivere nel progetto.
async function scaricaCSV(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta Excel (CSV)' }).click()
  ]);
  const percorso = await download.path();
  expect(percorso).toBeTruthy();
  return { nome: download.suggestedFilename(), testo: await readFile(percorso, 'utf8') };
}

test.describe('finanziamento-capitale: originale a confronto con la versione attuale', () => {

  test('output iniziali identici', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    const statoAttuale = await leggiStato(attuale);
    const statoOriginale = await leggiStato(originale);

    // Controlli di non vacuità: la pagina caricata deve essere quella attesa
    expect(statoAttuale.titolo).toContain('Simulatore Finanziamento');
    expect(statoAttuale.kpi.rataTan).toBe('352,28 €');
    expect(statoAttuale.kpi.numRate).toBe('48 rate (4 anni)');
    expect(statoAttuale.tabella).toHaveLength(48);

    expect(statoAttuale).toEqual(statoOriginale);
    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

  test('stesse modifiche ai campi numerici: output identici', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    for (const p of [attuale, originale]) {
      await p.fill('#importo', '20000');
      await p.fill('#mesi', '24');
      await p.fill('#tan', '5.5');
      await p.fill('#taeg', '7.2');
    }

    const statoAttuale = await leggiStato(attuale);
    const statoOriginale = await leggiStato(originale);

    expect(statoAttuale.kpi.numRate).toBe('24 rate (2 anni)');
    expect(statoAttuale.tabella).toHaveLength(24);
    expect(statoAttuale.avvisoVisibile).toBe(false);
    expect(statoAttuale).toEqual(statoOriginale);
    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

  test('casi limite identici: TAN a zero, TAEG < TAN e TAEG a zero', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    // TAN = 0: rata = capitale / rate, interessi nulli
    for (const p of [attuale, originale]) await p.fill('#tan', '0');
    let statoAttuale = await leggiStato(attuale);
    let statoOriginale = await leggiStato(originale);
    expect(statoAttuale.kpi.rataTan).toBe('312,50 €');
    expect(statoAttuale.kpi.interessiTan).toBe('0,00 €');
    expect(statoAttuale.kpi.saldoTan).toBe('15.000,00 €');
    expect(statoAttuale).toEqual(statoOriginale);

    // TAEG < TAN: l'avviso deve comparire in entrambe le versioni
    for (const p of [attuale, originale]) {
      await p.fill('#tan', '6');
      await p.fill('#taeg', '3');
    }
    statoAttuale = await leggiStato(attuale);
    statoOriginale = await leggiStato(originale);
    expect(statoAttuale.avvisoVisibile).toBe(true);
    expect(statoAttuale).toEqual(statoOriginale);

    // TAEG = 0: nessun avviso (condizione taeg > 0) in entrambe le versioni
    for (const p of [attuale, originale]) await p.fill('#taeg', '0');
    statoAttuale = await leggiStato(attuale);
    statoOriginale = await leggiStato(originale);
    expect(statoAttuale.avvisoVisibile).toBe(false);
    expect(statoAttuale.kpi.rataTaeg).toBe('312,50 €');
    expect(statoAttuale).toEqual(statoOriginale);

    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

  test('slider, sincronizzazione e clamp identici', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    // Slider → campo numerico
    for (const p of [attuale, originale]) await impostaSlider(p, '#range-importo', '50000');
    let statoAttuale = await leggiStato(attuale);
    let statoOriginale = await leggiStato(originale);
    expect(statoAttuale.ingressi.importo).toBe('50000');
    expect(statoAttuale).toEqual(statoOriginale);

    // Campo oltre il massimo dello slider: clamp del cursore a 100.000
    for (const p of [attuale, originale]) await p.fill('#importo', '150000');
    statoAttuale = await leggiStato(attuale);
    statoOriginale = await leggiStato(originale);
    expect(statoAttuale.ingressi.importo).toBe('150000');
    expect(statoAttuale.ingressi.rangeImporto).toBe('100000');
    expect(statoAttuale).toEqual(statoOriginale);

    // Durata oltre il massimo dello slider: clamp del cursore a 120
    for (const p of [attuale, originale]) await p.fill('#mesi', '200');
    statoAttuale = await leggiStato(attuale);
    statoOriginale = await leggiStato(originale);
    expect(statoAttuale.ingressi.rangeMesi).toBe('120');
    expect(statoAttuale.tabella).toHaveLength(200);
    expect(statoAttuale).toEqual(statoOriginale);

    // Slider del TAN → campo numerico
    for (const p of [attuale, originale]) await impostaSlider(p, '#range-tan', '10');
    statoAttuale = await leggiStato(attuale);
    statoOriginale = await leggiStato(originale);
    expect(statoAttuale.ingressi.tan).toBe('10');
    expect(statoAttuale).toEqual(statoOriginale);

    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

  test('export CSV identico: nome file e contenuto', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    for (const p of [attuale, originale]) {
      await p.fill('#importo', '12345');
      await p.fill('#mesi', '12');
      await p.fill('#tan', '7.7');
      await p.fill('#taeg', '9.9');
    }

    const csvAttuale = await scaricaCSV(attuale);
    const csvOriginale = await scaricaCSV(originale);

    expect(csvAttuale.nome).toBe('piano_ammortamento.csv');
    expect(csvOriginale.nome).toBe(csvAttuale.nome);

    // Controlli di non vacuità sul contenuto
    const righe = csvAttuale.testo.trimEnd().split('\n');
    expect(righe).toHaveLength(13); // intestazione + 12 rate
    expect(righe[0]).toBe('Rata;Importo Rata;Quota Capitale;Quota Interessi;Capitale Residuo');

    // Il CSV non contiene timestamp o dati variabili: il confronto è diretto
    expect(csvAttuale.testo).toBe(csvOriginale.testo);
    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

  test('stampa: window.print chiamato in entrambe le versioni', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    for (const p of [attuale, originale]) {
      await p.evaluate(() => {
        window.__stampeEffettuate = 0;
        window.print = () => { window.__stampeEffettuate += 1; };
      });
    }
    await attuale.getByRole('button', { name: 'Stampa / Salva PDF' }).click();
    await originale.getByRole('button', { name: 'Stampa / Salva PDF' }).click();

    const stampeAttuale = await attuale.evaluate(() => window.__stampeEffettuate);
    const stampeOriginale = await originale.evaluate(() => window.__stampeEffettuate);
    expect(stampeAttuale).toBe(1);
    expect(stampeOriginale).toBe(stampeAttuale);
    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

  test('reload: nessuna persistenza, stato ripristinato in modo identico', async ({ page, context }) => {
    const { attuale, originale, erroriAttuale, erroriOriginale } =
      await apriEntrambeLeVersioni(page, context);

    for (const p of [attuale, originale]) {
      await p.fill('#importo', '20000');
      await p.fill('#mesi', '24');
      await p.fill('#tan', '5');
    }
    for (const p of [attuale, originale]) await p.reload();

    const statoAttuale = await leggiStato(attuale);
    const statoOriginale = await leggiStato(originale);
    expect(statoAttuale.ingressi.importo).toBe('15000');
    expect(statoAttuale.ingressi.mesi).toBe('48');
    expect(statoAttuale.kpi.rataTan).toBe('352,28 €');
    expect(statoAttuale.tabella).toHaveLength(48);
    expect(statoAttuale).toEqual(statoOriginale);
    expect(erroriAttuale).toEqual([]);
    expect(erroriOriginale).toEqual([]);
  });

});
