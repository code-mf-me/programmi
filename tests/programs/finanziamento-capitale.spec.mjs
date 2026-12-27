// Test della versione pubblicata locale di «Simulatore Finanziamento TAN & TAEG».
// Slug: finanziamento-capitale — selettori derivati dagli ID del sorgente HTML.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { currentPath } from '../config.mjs';

const SLUG = 'finanziamento-capitale';
const URL_PUBBLICATA = currentPath(SLUG);

// Replica delle formule del sorgente (stessa aritmetica IEEE-754) per calcolare
// i valori attesi. I confronti numerici usano la tolleranza di 0,005 € perché la
// pagina mostra valori arrotondati a due decimali in locale it-IT.
function calcolaRata(capitale, tassoAnnuo, mesi) {
  if (mesi <= 0) return 0;
  if (tassoAnnuo <= 0) return capitale / mesi;
  const i = (tassoAnnuo / 100) / 12;
  return capitale * (i / (1 - Math.pow(1 + i, -mesi)));
}

function pianoAtteso(importo, tan, mesi) {
  const rataTan = calcolaRata(importo, tan, mesi);
  const tassoMensile = (tan / 100) / 12;
  let residuo = importo;
  let interessiTan = 0;
  const righe = [];
  for (let r = 1; r <= mesi; r++) {
    let quotaInteressi = residuo * tassoMensile;
    let quotaCapitale = rataTan - quotaInteressi;
    let rataCorrente = rataTan;
    if (r === mesi) {
      quotaCapitale = residuo;
      rataCorrente = quotaCapitale + quotaInteressi;
      residuo = 0;
    } else {
      residuo = Math.max(0, residuo - quotaCapitale);
    }
    interessiTan += quotaInteressi;
    righe.push({ rata: r, rataCorrente, quotaCapitale, quotaInteressi, residuo });
  }
  return { rataTan, interessiTan, saldoTan: importo + interessiTan, righe };
}

function scenarioAtteso(importo, mesi, tan, taeg) {
  const piano = pianoAtteso(importo, tan, mesi);
  const rataTaeg = calcolaRata(importo, taeg, mesi);
  const saldoTaeg = rataTaeg * mesi;
  const interessiECostiTaeg = Math.max(0, saldoTaeg - importo);
  const speseExtraTaeg = Math.max(0, saldoTaeg - piano.saldoTan);
  const base = Math.max(saldoTaeg, piano.saldoTan, 1);
  return {
    ...piano,
    rataTaeg,
    saldoTaeg,
    interessiECostiTaeg,
    speseExtraTaeg,
    percCapitale: (importo / base) * 100,
    percInteressi: (piano.interessiTan / base) * 100,
    percSpese: (speseExtraTaeg / base) * 100
  };
}

// Converte «1.909,22 €» in 1909.22 (tollera anche eventuali prefissi di testo).
function parseEuro(testo) {
  const pulito = String(testo).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
  return Number(pulito);
}

async function valoreKpi(page, selettore) {
  return parseEuro(await page.locator(selettore).textContent());
}

async function larghezzaBarra(page, selettore) {
  return parseFloat(await page.locator(selettore).evaluate(elemento => elemento.style.width));
}

async function celleDellaRiga(riga) {
  const testi = await riga.locator('td').allTextContents();
  return testi.map(testo => testo.trim());
}

// Muove uno slider come farebbe l'utente: imposta il valore e scatena l'evento input.
async function impostaSlider(page, selettore, valore) {
  await page.locator(selettore).evaluate((elemento, v) => {
    elemento.value = v;
    elemento.dispatchEvent(new Event('input', { bubbles: true }));
  }, String(valore));
}

// Raccoglie gli errori JavaScript della pagina: il test fallisce se l'array non è vuoto.
function raccogliErroriPagina(page) {
  const errori = [];
  page.on('pageerror', errore => errori.push(errore.message));
  return errori;
}

test.describe('Simulatore finanziamento TAN & TAEG — versione pubblicata', () => {

  test('titolo, valori iniziali e risultati dello scenario baseline', async ({ page }) => {
    const errori = raccogliErroriPagina(page);
    await page.goto(URL_PUBBLICATA);

    await expect(page).toHaveTitle('Simulatore Finanziamento Pro - TAN & TAEG');
    await expect(page.locator('h1')).toHaveText('Simulatore Finanziamento TAN & TAEG');

    // Valori iniziali dei controlli (15.000 €, 48 rate, TAN 6,00, TAEG 6,95)
    await expect(page.locator('#importo')).toHaveValue('15000');
    await expect(page.locator('#mesi')).toHaveValue('48');
    await expect(page.locator('#tan')).toHaveValue('6.00');
    await expect(page.locator('#taeg')).toHaveValue('6.95');
    expect(await page.locator('#range-importo').inputValue()).toBe('15000');
    expect(await page.locator('#range-mesi').inputValue()).toBe('48');
    expect(await page.locator('#range-tan').inputValue()).toBe('6');
    // Lo slider TAEG ha step 0,1: il valore 6,95 viene normalizzato dal browser (6,9 o 7)
    const rangeTaeg = Number(await page.locator('#range-taeg').inputValue());
    expect(rangeTaeg).toBeGreaterThanOrEqual(6.9);
    expect(rangeTaeg).toBeLessThanOrEqual(7);
    await expect(page.locator('#anni-label')).toHaveText('4 anni');
    await expect(page.locator('#avviso-tassi')).toBeHidden();

    // Risultati dello scenario baseline
    const atteso = scenarioAtteso(15000, 48, 6, 6.95);
    expect(await valoreKpi(page, '#res-rata-tan')).toBeCloseTo(atteso.rataTan, 2);
    expect(await valoreKpi(page, '#res-interessi-tan')).toBeCloseTo(atteso.interessiTan, 2);
    await expect(page.locator('#res-num-rate-1')).toHaveText('48 rate (4 anni)');
    expect(await valoreKpi(page, '#res-capitale')).toBeCloseTo(15000, 2);
    expect(await valoreKpi(page, '#res-saldo-tan')).toBeCloseTo(atteso.saldoTan, 2);
    expect(await valoreKpi(page, '#res-rata-taeg')).toBeCloseTo(atteso.rataTaeg, 2);
    expect(await valoreKpi(page, '#res-interessi-taeg')).toBeCloseTo(atteso.interessiECostiTaeg, 2);
    expect(await valoreKpi(page, '#res-saldo-taeg')).toBeCloseTo(atteso.saldoTaeg, 2);
    expect(await valoreKpi(page, '#res-spese-taeg')).toBeCloseTo(atteso.speseExtraTaeg, 2);

    // Barra di ripartizione: larghezze, etichette dei segmenti e legenda
    expect(await larghezzaBarra(page, '#bar-cap')).toBeCloseTo(atteso.percCapitale, 4);
    expect(await larghezzaBarra(page, '#bar-int')).toBeCloseTo(atteso.percInteressi, 4);
    expect(await larghezzaBarra(page, '#bar-spese')).toBeCloseTo(atteso.percSpese, 4);
    await expect(page.locator('#bar-cap')).toHaveText('87%');
    await expect(page.locator('#bar-int')).toHaveText('11%');
    await expect(page.locator('#bar-spese')).toHaveText(''); // sotto la soglia del 6%
    await expect(page.locator('#leg-cap')).toHaveText(`Capitale (${atteso.percCapitale.toFixed(1)}%)`);
    await expect(page.locator('#leg-int')).toHaveText(`Interessi TAN (${atteso.percInteressi.toFixed(1)}%)`);
    await expect(page.locator('#leg-spese')).toHaveText(`Spese TAEG (${atteso.percSpese.toFixed(1)}%)`);
    const incidenza = await page.locator('#incidenza-totale').textContent();
    expect(incidenza).toContain('Costo globale prestito:');
    expect(parseEuro(incidenza)).toBeCloseTo(atteso.interessiECostiTaeg, 2);

    // Piano di ammortamento: 48 righe, prima e ultima rata, righe di fine anno
    const righe = page.locator('#corpo-tabella tr');
    await expect(righe).toHaveCount(48);

    const primaRiga = await celleDellaRiga(righe.nth(0));
    expect(primaRiga[0]).toBe('1');
    expect(primaRiga[3]).toBe('75,00 €'); // quota interessi = 15.000 × 6%/12, valore esatto
    expect(parseEuro(primaRiga[1])).toBeCloseTo(atteso.righe[0].rataCorrente, 2);
    expect(parseEuro(primaRiga[2])).toBeCloseTo(atteso.righe[0].quotaCapitale, 2);
    expect(parseEuro(primaRiga[3])).toBeCloseTo(atteso.righe[0].quotaInteressi, 2);
    expect(parseEuro(primaRiga[4])).toBeCloseTo(atteso.righe[0].residuo, 2);

    const penultimaRiga = await celleDellaRiga(righe.nth(46));
    const ultimaRiga = await celleDellaRiga(righe.nth(47));
    expect(ultimaRiga[0]).toBe('48');
    expect(ultimaRiga[4]).toBe('0,00 €'); // residuo finale azzerato
    // Ultima rata: la quota capitale è il residuo della rata precedente (stesso valore)
    expect(ultimaRiga[2]).toBe(penultimaRiga[4]);
    expect(parseEuro(ultimaRiga[2])).toBeCloseTo(atteso.righe[47].quotaCapitale, 2);
    expect(parseEuro(ultimaRiga[3])).toBeCloseTo(atteso.righe[47].quotaInteressi, 2);

    const classi = await righe.evaluateAll(elementi => elementi.map(elemento => elemento.className));
    expect(classi.filter(classe => classe === 'year-end')).toHaveLength(3);
    expect(classi[11]).toBe('year-end'); // rata 12
    expect(classi[23]).toBe('year-end'); // rata 24
    expect(classi[35]).toBe('year-end'); // rata 36
    expect(classi[47]).toBe('');         // l'ultima rata non è marcata come fine anno

    expect(errori).toEqual([]);
  });

  test('controlli: avviso TAEG < TAN, etichetta durata e slider sincronizzati', async ({ page }) => {
    const errori = raccogliErroriPagina(page);
    await page.goto(URL_PUBBLICATA);

    // TAEG inferiore al TAN: compare l'avviso e le spese TAEG si azzerano
    await page.fill('#taeg', '5');
    await expect(page.locator('#avviso-tassi')).toBeVisible();
    await expect(page.locator('#res-spese-taeg')).toHaveText('0,00 €');
    const attesoTaeg5 = scenarioAtteso(15000, 48, 6, 5);
    expect(await valoreKpi(page, '#res-rata-taeg')).toBeCloseTo(attesoTaeg5.rataTaeg, 2);
    expect(await valoreKpi(page, '#res-saldo-taeg')).toBeCloseTo(attesoTaeg5.saldoTaeg, 2);
    expect(await valoreKpi(page, '#res-saldo-taeg')).toBeLessThan(await valoreKpi(page, '#res-saldo-tan'));

    // TAEG = 0: nessun avviso (serve taeg > 0) e rata TAEG = capitale / rate
    await page.fill('#taeg', '0');
    await expect(page.locator('#avviso-tassi')).toBeHidden();
    await expect(page.locator('#res-rata-taeg')).toHaveText('312,50 €');
    await expect(page.locator('#res-interessi-taeg')).toHaveText('0,00 €');
    await expect(page.locator('#res-saldo-taeg')).toHaveText('15.000,00 €');

    // Etichetta della durata in anni/mesi e numero di righe della tabella
    await page.fill('#taeg', '6.95');
    await page.fill('#mesi', '30');
    await expect(page.locator('#anni-label')).toHaveText('2 anni e 6 mesi');
    await expect(page.locator('#res-num-rate-1')).toHaveText('30 rate (2 anni e 6 mesi)');
    await expect(page.locator('#corpo-tabella tr')).toHaveCount(30);

    await page.fill('#mesi', '12');
    await expect(page.locator('#anni-label')).toHaveText('1 anno');
    await expect(page.locator('#res-num-rate-1')).toHaveText('12 rate (1 anno)');

    await page.fill('#mesi', '1');
    await expect(page.locator('#anni-label')).toHaveText('1 mese');
    // Comportamento originale preservato: «1 rate» anche al singolare
    await expect(page.locator('#res-num-rate-1')).toHaveText('1 rate (1 mese)');
    await expect(page.locator('#corpo-tabella tr')).toHaveCount(1);
    await expect(page.locator('#corpo-tabella tr').nth(0).locator('td').nth(4)).toHaveText('0,00 €');

    // Slider → campo numerico
    await page.fill('#mesi', '48');
    await impostaSlider(page, '#range-importo', '50000');
    await expect(page.locator('#importo')).toHaveValue('50000');
    await expect(page.locator('#res-capitale')).toHaveText('50.000,00 €');

    await impostaSlider(page, '#range-tan', '10');
    await expect(page.locator('#tan')).toHaveValue('10');

    // Campo numerico oltre il massimo dello slider: clamp solo sul cursore
    await page.fill('#importo', '150000');
    await expect(page.locator('#importo')).toHaveValue('150000');
    expect(await page.locator('#range-importo').inputValue()).toBe('100000');
    await expect(page.locator('#res-capitale')).toHaveText('150.000,00 €');

    await page.fill('#mesi', '200');
    expect(await page.locator('#range-mesi').inputValue()).toBe('120');
    await expect(page.locator('#anni-label')).toHaveText('16 anni e 8 mesi');
    await expect(page.locator('#corpo-tabella tr')).toHaveCount(200);

    expect(errori).toEqual([]);
  });

  test('calcoli: TAN a zero, scenario modificato e coerenza del piano', async ({ page }) => {
    const errori = raccogliErroriPagina(page);
    await page.goto(URL_PUBBLICATA);

    // TAN = 0: rata = capitale / rate, interessi nulli, saldo pari al capitale
    await page.fill('#tan', '0');
    await expect(page.locator('#res-rata-tan')).toHaveText('312,50 €');
    await expect(page.locator('#res-interessi-tan')).toHaveText('0,00 €');
    await expect(page.locator('#res-saldo-tan')).toHaveText('15.000,00 €');
    const attesoZero = scenarioAtteso(15000, 48, 0, 6.95);
    expect(await valoreKpi(page, '#res-spese-taeg')).toBeCloseTo(attesoZero.speseExtraTaeg, 2);
    const primaRigaZero = await celleDellaRiga(page.locator('#corpo-tabella tr').nth(0));
    expect(primaRigaZero).toEqual(['1', '312,50 €', '312,50 €', '0,00 €', '14.687,50 €']);

    // Scenario modificato: 20.000 €, 24 rate, TAN 5%, TAEG 8%
    await page.fill('#importo', '20000');
    await page.fill('#mesi', '24');
    await page.fill('#tan', '5');
    await page.fill('#taeg', '8');
    const atteso = scenarioAtteso(20000, 24, 5, 8);
    expect(await valoreKpi(page, '#res-rata-tan')).toBeCloseTo(atteso.rataTan, 2);
    expect(await valoreKpi(page, '#res-interessi-tan')).toBeCloseTo(atteso.interessiTan, 2);
    expect(await valoreKpi(page, '#res-saldo-tan')).toBeCloseTo(atteso.saldoTan, 2);
    expect(await valoreKpi(page, '#res-rata-taeg')).toBeCloseTo(atteso.rataTaeg, 2);
    expect(await valoreKpi(page, '#res-interessi-taeg')).toBeCloseTo(atteso.interessiECostiTaeg, 2);
    expect(await valoreKpi(page, '#res-saldo-taeg')).toBeCloseTo(atteso.saldoTaeg, 2);
    expect(await valoreKpi(page, '#res-capitale')).toBeCloseTo(20000, 2);
    expect(await valoreKpi(page, '#res-spese-taeg')).toBeCloseTo(atteso.speseExtraTaeg, 2);
    await expect(page.locator('#res-num-rate-1')).toHaveText('24 rate (2 anni)');
    await expect(page.locator('#avviso-tassi')).toBeHidden();

    const righe = page.locator('#corpo-tabella tr');
    await expect(righe).toHaveCount(24);
    const primaRiga = await celleDellaRiga(righe.nth(0));
    expect(parseEuro(primaRiga[1])).toBeCloseTo(atteso.righe[0].rataCorrente, 2);
    expect(parseEuro(primaRiga[2])).toBeCloseTo(atteso.righe[0].quotaCapitale, 2);
    expect(parseEuro(primaRiga[3])).toBeCloseTo(atteso.righe[0].quotaInteressi, 2); // 83,33 €
    expect(parseEuro(primaRiga[4])).toBeCloseTo(atteso.righe[0].residuo, 2);

    // Ultima rata: quota capitale pari al residuo precedente, residuo finale a zero
    const penultima = await celleDellaRiga(righe.nth(22));
    const ultima = await celleDellaRiga(righe.nth(23));
    expect(ultima[0]).toBe('24');
    expect(ultima[2]).toBe(penultima[4]);
    expect(ultima[4]).toBe('0,00 €');

    // La somma delle quote capitale visualizzate torna al capitale finanziato
    const quoteCapitale = await righe.locator('td:nth-child(3)').allTextContents();
    const sommaQuote = quoteCapitale.reduce((totale, testo) => totale + parseEuro(testo), 0);
    expect(sommaQuote).toBeCloseTo(20000, 0);

    expect(errori).toEqual([]);
  });

  test('export CSV: nome file, struttura e contenuto del piano', async ({ page }) => {
    const errori = raccogliErroriPagina(page);
    await page.goto(URL_PUBBLICATA);

    // Il download viene letto dal percorso temporaneo di Playwright, senza scrivere nel progetto
    const scaricaCSV = async () => {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'Esporta Excel (CSV)' }).click()
      ]);
      const percorso = await download.path();
      expect(percorso).toBeTruthy();
      return { nome: download.suggestedFilename(), testo: await readFile(percorso, 'utf8') };
    };

    const csv = await scaricaCSV();
    expect(csv.nome).toBe('piano_ammortamento.csv');
    const righe = csv.testo.trimEnd().split('\n');
    expect(righe[0]).toBe('Rata;Importo Rata;Quota Capitale;Quota Interessi;Capitale Residuo');
    expect(righe).toHaveLength(49); // intestazione + 48 rate
    righe.slice(1).forEach((riga, indice) => {
      const campi = riga.split(';');
      expect(campi).toHaveLength(5);
      expect(campi[0]).toBe(String(indice + 1));
      campi.slice(1).forEach(campo => expect(campo).toMatch(/^-?\d+,\d{2}$/));
    });
    expect(righe[48].endsWith(';0,00')).toBe(true); // residuo finale nullo

    // Coerenza del CSV con le formule del piano (valori grezzi con due decimali)
    const atteso = scenarioAtteso(15000, 48, 6, 6.95);
    const campiPrimaRiga = righe[1].split(';').slice(1).map(campo => Number(campo.replace(',', '.')));
    expect(campiPrimaRiga[0]).toBeCloseTo(atteso.righe[0].rataCorrente, 2);
    expect(campiPrimaRiga[1]).toBeCloseTo(atteso.righe[0].quotaCapitale, 2);
    expect(campiPrimaRiga[2]).toBeCloseTo(atteso.righe[0].quotaInteressi, 2);
    expect(campiPrimaRiga[3]).toBeCloseTo(atteso.righe[0].residuo, 2);

    // Il CSV segue il numero di rate impostato
    await page.fill('#mesi', '12');
    const csv12 = await scaricaCSV();
    const righe12 = csv12.testo.trimEnd().split('\n');
    expect(righe12).toHaveLength(13); // intestazione + 12 rate
    expect(righe12[12].startsWith('12;')).toBe(true);
    expect(righe12[12].endsWith(';0,00')).toBe(true);

    expect(errori).toEqual([]);
  });

  test('stampa: il pulsante «Stampa / Salva PDF» richiama window.print', async ({ page }) => {
    const errori = raccogliErroriPagina(page);
    await page.goto(URL_PUBBLICATA);

    // Sostituisce window.print con uno stub che conta le chiamate
    await page.evaluate(() => {
      window.__stampeEffettuate = 0;
      window.print = () => { window.__stampeEffettuate += 1; };
    });

    const pulsante = page.getByRole('button', { name: 'Stampa / Salva PDF' });
    await expect(pulsante).toBeVisible();
    await pulsante.click();
    expect(await page.evaluate(() => window.__stampeEffettuate)).toBe(1);
    await pulsante.click();
    expect(await page.evaluate(() => window.__stampeEffettuate)).toBe(2);

    expect(errori).toEqual([]);
  });

  test('nessuna persistenza: il reload ripristina i valori iniziali', async ({ page }) => {
    const errori = raccogliErroriPagina(page);
    await page.goto(URL_PUBBLICATA);

    await page.fill('#importo', '20000');
    await page.fill('#mesi', '24');
    await page.fill('#tan', '5');
    await page.fill('#taeg', '8');
    await expect(page.locator('#res-capitale')).toHaveText('20.000,00 €');
    await expect(page.locator('#corpo-tabella tr')).toHaveCount(24);

    await page.reload();
    await expect(page.locator('#importo')).toHaveValue('15000');
    await expect(page.locator('#mesi')).toHaveValue('48');
    await expect(page.locator('#tan')).toHaveValue('6.00');
    await expect(page.locator('#taeg')).toHaveValue('6.95');
    await expect(page.locator('#res-rata-tan')).toHaveText('352,28 €');
    await expect(page.locator('#res-num-rate-1')).toHaveText('48 rate (4 anni)');
    await expect(page.locator('#corpo-tabella tr')).toHaveCount(48);

    expect(errori).toEqual([]);
  });

});
