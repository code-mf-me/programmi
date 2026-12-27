import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { baselinePath, currentPath, hasOriginals } from '../config.mjs';

const SLUG = 'finanziamento-rata';

/**
 * Apre la versione originale (baseline) e quella attuale (pubblicata locale)
 * in due pagine distinte e raccoglie gli errori JavaScript di entrambe.
 */
async function apriEntrambe(page, context) {
  const originale = await context.newPage();
  const errori = { originale: [], attuale: [] };
  originale.on('pageerror', errore => errori.originale.push(errore.message));
  page.on('pageerror', errore => errori.attuale.push(errore.message));
  await originale.goto(baselinePath(SLUG));
  await page.goto(currentPath(SLUG));
  return { originale, attuale: page, errori };
}

/** Legge tutti gli output applicativi della pagina per il confronto. */
async function leggiStato(pagina) {
  const stato = {
    titolo: await pagina.title(),
    h1: await pagina.locator('h1').innerText(),
    anniLabel: await pagina.locator('#anni-label').innerText(),
    avvisoVisibile: await pagina.locator('#avviso-tassi').isVisible(),
    numeroRighe: await pagina.locator('#corpo-tabella tr').count(),
    righeFineAnno: await pagina.locator('#corpo-tabella tr.year-end').count(),
    tabella: await pagina.locator('#corpo-tabella').innerText(),
    valori: {},
    kpi: {},
    legenda: {},
    barre: {}
  };
  for (const id of ['rata', 'mesi', 'tan', 'taeg', 'range-rata', 'range-mesi', 'range-tan', 'range-taeg']) {
    stato.valori[id] = await pagina.locator(`#${id}`).inputValue();
  }
  for (const id of [
    'res-rata-tan', 'res-num-rate-1', 'res-interessi-tan', 'res-saldo-tan',
    'res-rata-taeg', 'res-interessi-taeg', 'res-saldo-taeg',
    'res-capitale', 'res-netto-taeg', 'res-spese-taeg', 'incidenza-totale'
  ]) {
    stato.kpi[id] = await pagina.locator(`#${id}`).innerText();
  }
  for (const id of ['leg-cap', 'leg-int', 'leg-spese']) {
    stato.legenda[id] = await pagina.locator(`#${id}`).innerText();
  }
  for (const id of ['bar-cap', 'bar-int', 'bar-spese']) {
    stato.barre[id] = {
      larghezza: await pagina.locator(`#${id}`).evaluate(elemento => elemento.style.width),
      testo: await pagina.locator(`#${id}`).innerText()
    };
  }
  return stato;
}

/** Applica la stessa modifica su entrambe le pagine. */
async function impostaParametriSuEntrambe(pagine, { rata, mesi, tan, taeg }) {
  for (const pagina of pagine) {
    if (rata !== undefined) await pagina.locator('#rata').fill(String(rata));
    if (mesi !== undefined) await pagina.locator('#mesi').fill(String(mesi));
    if (tan !== undefined) await pagina.locator('#tan').fill(String(tan));
    if (taeg !== undefined) await pagina.locator('#taeg').fill(String(taeg));
  }
}

async function scaricaCsv(pagina) {
  const [download] = await Promise.all([
    pagina.waitForEvent('download'),
    pagina.getByRole('button', { name: 'Esporta Excel (CSV)' }).click()
  ]);
  const percorsoFile = await download.path();
  expect(percorsoFile).toBeTruthy();
  return { nome: download.suggestedFilename(), contenuto: await readFile(percorsoFile, 'utf8') };
}

test('Output iniziali identici tra originale e versione attuale', async ({ page, context }) => {
  test.skip(!hasOriginals, 'Richiede i file locali in originali/');
  const { originale, attuale, errori } = await apriEntrambe(page, context);

  const statoOriginale = await leggiStato(originale);
  const statoAttuale = await leggiStato(attuale);

  // Controlli di sanità: entrambe le pagine devono essere caricate davvero
  expect(statoOriginale.titolo).toBe('Calcolo Finanziamento da Rata - TAN & TAEG');
  expect(statoOriginale.numeroRighe).toBe(48);
  expect(statoOriginale.kpi['res-capitale']).toBe('14.903,11 €');
  expect(statoOriginale.kpi['res-saldo-tan']).toBe('16.800,00 €');

  expect(statoAttuale).toEqual(statoOriginale);
  expect(errori.attuale).toEqual(errori.originale);
  expect(errori.attuale).toEqual([]);
});

test('Le stesse modifiche producono gli stessi output', async ({ page, context }) => {
  test.skip(!hasOriginals, 'Richiede i file locali in originali/');
  const { originale, attuale, errori } = await apriEntrambe(page, context);
  const pagine = [originale, attuale];

  // Stessa sequenza di modifiche sui campi numerici di entrambe le pagine
  await impostaParametriSuEntrambe(pagine, { rata: 500, mesi: 24, tan: 8, taeg: 9.5 });
  const dopoCampiOriginale = await leggiStato(originale);
  const dopoCampiAttuale = await leggiStato(attuale);

  // Controlli di sanità: la modifica deve essere effettivamente applicata
  expect(dopoCampiOriginale.kpi['res-capitale']).toBe('11.055,27 €');
  expect(dopoCampiOriginale.numeroRighe).toBe(24);
  expect(dopoCampiOriginale.anniLabel).toBe('2 anni');

  expect(dopoCampiAttuale).toEqual(dopoCampiOriginale);

  // Stessa modifica tramite slider: TAN 10 > TAEG 9,5, quindi avviso visibile
  for (const pagina of pagine) await pagina.locator('#range-tan').fill('10');
  const dopoSliderOriginale = await leggiStato(originale);
  const dopoSliderAttuale = await leggiStato(attuale);

  expect(dopoSliderOriginale.valori['tan']).toBe('10');
  expect(dopoSliderOriginale.avvisoVisibile).toBe(true);

  expect(dopoSliderAttuale).toEqual(dopoSliderOriginale);
  expect(errori.attuale).toEqual(errori.originale);
  expect(errori.attuale).toEqual([]);
});

test('Il contenuto del CSV export è identico dopo le stesse modifiche', async ({ page, context }) => {
  test.skip(!hasOriginals, 'Richiede i file locali in originali/');
  const { originale, attuale, errori } = await apriEntrambe(page, context);

  await impostaParametriSuEntrambe([originale, attuale], { rata: 500, mesi: 24, tan: 8, taeg: 9.5 });

  const csvOriginale = await scaricaCsv(originale);
  const csvAttuale = await scaricaCsv(attuale);

  // Controlli di sanità sul CSV della baseline (intestazione + 24 rate)
  expect(csvOriginale.nome).toBe('piano_ammortamento_da_rata.csv');
  const righe = csvOriginale.contenuto.trim().split('\n');
  expect(righe.length).toBe(25);
  expect(righe[0]).toBe('Rata;Importo Rata;Quota Capitale;Quota Interessi;Capitale Residuo');
  expect(righe[1]).toBe('1;500,00;426,30;73,70;10628,97');
  expect(righe[24]).toBe('24;500,00;496,69;3,31;0,00');

  // Il CSV non contiene timestamp o dati variabili: confronto integrale del contenuto
  expect(csvAttuale).toEqual(csvOriginale);
  expect(errori.attuale).toEqual(errori.originale);
  expect(errori.attuale).toEqual([]);
});

test('Il comportamento del pulsante di stampa è identico', async ({ page, context }) => {
  test.skip(!hasOriginals, 'Richiede i file locali in originali/');
  const { originale, attuale, errori } = await apriEntrambe(page, context);

  // Stub di window.print su entrambe le pagine, poi click sullo stesso pulsante
  for (const pagina of [originale, attuale]) {
    await pagina.evaluate(() => {
      window.__stampeChiamate = 0;
      window.print = () => { window.__stampeChiamate += 1; };
    });
    await pagina.getByRole('button', { name: 'Stampa / Salva PDF' }).click();
  }

  const chiamateOriginale = await originale.evaluate(() => window.__stampeChiamate);
  const chiamateAttuale = await attuale.evaluate(() => window.__stampeChiamate);
  expect(chiamateOriginale).toBe(1);
  expect(chiamateAttuale).toBe(chiamateOriginale);
  expect(errori.attuale).toEqual(errori.originale);
  expect(errori.attuale).toEqual([]);
});

test('Il ripristino dopo il ricaricamento è identico', async ({ page, context }) => {
  test.skip(!hasOriginals, 'Richiede i file locali in originali/');
  const { originale, attuale, errori } = await apriEntrambe(page, context);
  const pagine = [originale, attuale];

  const inizialeOriginale = await leggiStato(originale);
  const inizialeAttuale = await leggiStato(attuale);
  expect(inizialeAttuale).toEqual(inizialeOriginale);

  // Stesse modifiche su entrambe, poi ricaricamento: nessuno stato viene persistito
  await impostaParametriSuEntrambe(pagine, { rata: 700, mesi: 36, tan: 9, taeg: 10.5 });
  expect(await leggiStato(attuale)).toEqual(await leggiStato(originale));

  for (const pagina of pagine) await pagina.reload();

  const ripristinatoOriginale = await leggiStato(originale);
  const ripristinatoAttuale = await leggiStato(attuale);
  expect(ripristinatoOriginale).toEqual(inizialeOriginale);
  expect(ripristinatoAttuale).toEqual(ripristinatoOriginale);
  expect(errori.attuale).toEqual(errori.originale);
  expect(errori.attuale).toEqual([]);
});
