import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { currentPath } from '../config.mjs';

const PERCORSO = currentPath('finanziamento-rata');

/**
 * Converte un importo in euro formattato in italiano in un numero.
 * Per gli importi tra 1.000 e 9.999 il separatore delle migliaia dipende dalla
 * versione ICU del browser (es. "1896,89 €" oppure "1.896,89 €"): il confronto
 * numerico rende il test indipendente da quel dettaglio, verificandone il valore.
 */
function euroInNumero(testo) {
  return Number(testo.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
}

/** Apre la versione pubblicata locale e raccoglie gli errori JavaScript della pagina. */
async function apriProgramma(page) {
  const errori = [];
  page.on('pageerror', errore => errori.push(errore.message));
  await page.goto(PERCORSO);
  return errori;
}

async function impostaParametri(page, { rata, mesi, tan, taeg }) {
  if (rata !== undefined) await page.locator('#rata').fill(String(rata));
  if (mesi !== undefined) await page.locator('#mesi').fill(String(mesi));
  if (tan !== undefined) await page.locator('#tan').fill(String(tan));
  if (taeg !== undefined) await page.locator('#taeg').fill(String(taeg));
}

/** Scarica il CSV del piano di ammortamento e ne restituisce il contenuto testuale. */
async function scaricaCsv(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Esporta Excel (CSV)' }).click()
  ]);
  expect(download.suggestedFilename()).toBe('piano_ammortamento_da_rata.csv');
  const percorsoFile = await download.path();
  expect(percorsoFile).toBeTruthy();
  return readFile(percorsoFile, 'utf8');
}

test('Titolo, controlli e valori iniziali', async ({ page }) => {
  const errori = await apriProgramma(page);

  await expect(page).toHaveTitle('Calcolo Finanziamento da Rata - TAN & TAEG');
  await expect(page.locator('h1')).toHaveText('Calcolo Finanziamento da Rata Mensile');

  // Valori iniziali dei campi numerici e degli slider sincronizzati
  await expect(page.locator('#rata')).toHaveValue('350');
  await expect(page.locator('#mesi')).toHaveValue('48');
  await expect(page.locator('#tan')).toHaveValue('6.00');
  await expect(page.locator('#taeg')).toHaveValue('6.95');
  await expect(page.locator('#range-rata')).toHaveValue('350');
  await expect(page.locator('#range-mesi')).toHaveValue('48');
  await expect(page.locator('#range-tan')).toHaveValue('6');
  // Anomalia preesistente del sorgente: lo slider TAEG ha step 0,1, quindi il
  // browser arrotonda il valore 6,95 al passo più vicino (7); il campo resta 6.95.
  await expect(page.locator('#range-taeg')).toHaveValue('7');
  await expect(page.locator('#anni-label')).toHaveText('4 anni');
  await expect(page.locator('#avviso-tassi')).toBeHidden();

  // KPI dello scenario iniziale: 350 € × 48 mesi, TAN 6%, TAEG 6,95%
  await expect(page.locator('#res-rata-tan')).toHaveText('350,00 €');
  await expect(page.locator('#res-num-rate-1')).toHaveText('48 rate (4 anni)');
  await expect(page.locator('#res-saldo-tan')).toHaveText('16.800,00 €');
  await expect(page.locator('#res-saldo-taeg')).toHaveText('16.800,00 €');
  await expect(page.locator('#res-rata-taeg')).toHaveText('350,00 €');
  await expect(page.locator('#res-capitale')).toHaveText('14.903,11 €');
  await expect(page.locator('#res-netto-taeg')).toHaveText('14.630,24 €');
  await expect(page.locator('#res-spese-taeg')).toHaveText('272,87 €');
  expect(euroInNumero(await page.locator('#res-interessi-tan').innerText())).toBeCloseTo(1896.89, 2);
  expect(euroInNumero(await page.locator('#res-interessi-taeg').innerText())).toBeCloseTo(2169.76, 2);
  const incidenza = await page.locator('#incidenza-totale').innerText();
  expect(incidenza.startsWith('Costo globale prestito: ')).toBe(true);
  expect(euroInNumero(incidenza)).toBeCloseTo(2169.76, 2);

  // Barra grafica e legenda (percentuali sul saldo totale)
  await expect(page.locator('#leg-cap')).toHaveText('Capitale Netto (87.1%)');
  await expect(page.locator('#leg-int')).toHaveText('Interessi TAN (11.3%)');
  await expect(page.locator('#leg-spese')).toHaveText('Spese TAEG (1.6%)');
  await expect(page.locator('#bar-cap')).toHaveText('87%');
  await expect(page.locator('#bar-int')).toHaveText('11%');
  expect(await page.locator('#bar-spese').innerText()).toBe(''); // 1,6% sotto la soglia del 6%

  // Tabella del piano: 48 rate, prima riga, fine anno e ultima rata ricalcolata
  const righe = page.locator('#corpo-tabella tr');
  await expect(righe).toHaveCount(48);
  await expect(page.locator('#corpo-tabella tr.year-end')).toHaveCount(3); // rate 12, 24, 36
  await expect(righe.nth(0).locator('td'))
    .toHaveText(['1', '350,00 €', '275,48 €', '74,52 €', '14.627,63 €']);
  await expect(righe.nth(11)).toHaveClass(/year-end/);
  await expect(righe.nth(11).locator('td'))
    .toHaveText(['12', '350,00 €', '291,02 €', '58,98 €', '11.504,86 €']);
  await expect(righe.nth(47)).not.toHaveClass(/year-end/);
  await expect(righe.nth(47).locator('td'))
    .toHaveText(['48', '350,00 €', '348,26 €', '1,74 €', '0,00 €']);

  expect(errori).toEqual([]);
});

test('Gli slider aggiornano i campi numerici e ricalcolano', async ({ page }) => {
  const errori = await apriProgramma(page);

  await page.locator('#range-rata').fill('500');
  await expect(page.locator('#rata')).toHaveValue('500');
  await expect(page.locator('#res-rata-tan')).toHaveText('500,00 €');
  await expect(page.locator('#res-saldo-tan')).toHaveText('24.000,00 €');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(48);

  await page.locator('#range-mesi').fill('60');
  await expect(page.locator('#mesi')).toHaveValue('60');
  await expect(page.locator('#anni-label')).toHaveText('5 anni');
  await expect(page.locator('#res-num-rate-1')).toHaveText('60 rate (5 anni)');
  await expect(page.locator('#res-saldo-tan')).toHaveText('30.000,00 €'); // 500 € × 60
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(60);

  // TAN dallo slider oltre il TAEG: compare l'avviso sui tassi
  await page.locator('#range-tan').fill('10');
  await expect(page.locator('#tan')).toHaveValue('10');
  await expect(page.locator('#avviso-tassi')).toBeVisible();

  expect(errori).toEqual([]);
});

test('I campi numerici aggiornano gli slider, con clamp ai massimi', async ({ page }) => {
  const errori = await apriProgramma(page);

  // Oltre il massimo dello slider (2.500): il campo mantiene 3.000, lo slider si ferma
  await page.locator('#rata').fill('3000');
  await expect(page.locator('#rata')).toHaveValue('3000');
  await expect(page.locator('#range-rata')).toHaveValue('2500');
  expect(euroInNumero(await page.locator('#res-rata-tan').innerText())).toBeCloseTo(3000, 2);
  await expect(page.locator('#res-saldo-tan')).toHaveText('144.000,00 €'); // 3.000 € × 48

  await page.locator('#mesi').fill('24');
  await expect(page.locator('#range-mesi')).toHaveValue('24');
  await expect(page.locator('#anni-label')).toHaveText('2 anni');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(24);
  await expect(page.locator('#res-saldo-tan')).toHaveText('72.000,00 €'); // 3.000 € × 24

  // Oltre il massimo dello slider TAN (20): il campo mantiene 25, lo slider si ferma
  await page.locator('#tan').fill('25');
  await expect(page.locator('#tan')).toHaveValue('25');
  await expect(page.locator('#range-tan')).toHaveValue('20');

  expect(errori).toEqual([]);
});

test('Ricalcolo completo con rata 500 €, 24 mesi, TAN 8% e TAEG 9,5%', async ({ page }) => {
  const errori = await apriProgramma(page);
  await impostaParametri(page, { rata: 500, mesi: 24, tan: 8, taeg: 9.5 });

  await expect(page.locator('#res-rata-tan')).toHaveText('500,00 €');
  await expect(page.locator('#res-num-rate-1')).toHaveText('24 rate (2 anni)');
  await expect(page.locator('#res-saldo-tan')).toHaveText('12.000,00 €');
  await expect(page.locator('#res-saldo-taeg')).toHaveText('12.000,00 €');
  await expect(page.locator('#res-rata-taeg')).toHaveText('500,00 €');
  await expect(page.locator('#res-capitale')).toHaveText('11.055,27 €');
  await expect(page.locator('#res-netto-taeg')).toHaveText('10.889,81 €');
  await expect(page.locator('#res-interessi-tan')).toHaveText('944,73 €');
  await expect(page.locator('#res-spese-taeg')).toHaveText('165,46 €');
  expect(euroInNumero(await page.locator('#res-interessi-taeg').innerText())).toBeCloseTo(1110.19, 2);
  const incidenza = await page.locator('#incidenza-totale').innerText();
  expect(incidenza.startsWith('Costo globale prestito: ')).toBe(true);
  expect(euroInNumero(incidenza)).toBeCloseTo(1110.19, 2);

  await expect(page.locator('#leg-cap')).toHaveText('Capitale Netto (90.7%)');
  await expect(page.locator('#leg-int')).toHaveText('Interessi TAN (7.9%)');
  await expect(page.locator('#leg-spese')).toHaveText('Spese TAEG (1.4%)');
  await expect(page.locator('#bar-cap')).toHaveText('91%');
  expect(await page.locator('#bar-int').innerText()).toBe(''); // 7,9% sotto la soglia dell'8%
  expect(await page.locator('#bar-spese').innerText()).toBe(''); // 1,4% sotto la soglia del 6%

  const righe = page.locator('#corpo-tabella tr');
  await expect(righe).toHaveCount(24);
  await expect(page.locator('#corpo-tabella tr.year-end')).toHaveCount(1); // sola rata 12
  await expect(righe.nth(0).locator('td'))
    .toHaveText(['1', '500,00 €', '426,30 €', '73,70 €', '10.628,97 €']);
  await expect(righe.nth(23).locator('td'))
    .toHaveText(['24', '500,00 €', '496,69 €', '3,31 €', '0,00 €']);

  expect(errori).toEqual([]);
});

test('Casi limite: TAN zero, TAEG zero e avviso TAEG inferiore al TAN', async ({ page }) => {
  const errori = await apriProgramma(page);

  // TAN = 0: capitale pari al saldo versato, interessi nulli
  await page.locator('#tan').fill('0');
  await expect(page.locator('#res-capitale')).toHaveText('16.800,00 €');
  await expect(page.locator('#res-interessi-tan')).toHaveText('0,00 €');
  await expect(page.locator('#res-saldo-tan')).toHaveText('16.800,00 €');
  expect(euroInNumero(await page.locator('#res-spese-taeg').innerText())).toBeCloseTo(2169.76, 2);
  const righe = page.locator('#corpo-tabella tr');
  await expect(righe.nth(0).locator('td'))
    .toHaveText(['1', '350,00 €', '350,00 €', '0,00 €', '16.450,00 €']);
  await expect(righe.nth(47).locator('td'))
    .toHaveText(['48', '350,00 €', '350,00 €', '0,00 €', '0,00 €']);

  // TAEG = 0: nessun costo aggiuntivo, spese nulle e nessun avviso
  await page.locator('#taeg').fill('0');
  await expect(page.locator('#res-netto-taeg')).toHaveText('16.800,00 €');
  await expect(page.locator('#res-interessi-taeg')).toHaveText('0,00 €');
  await expect(page.locator('#res-spese-taeg')).toHaveText('0,00 €');
  await expect(page.locator('#avviso-tassi')).toBeHidden();

  // TAEG < TAN (entrambi > 0): avviso visibile; le «spese» sono azzerate dal clamp
  await impostaParametri(page, { tan: 10, taeg: 5 });
  await expect(page.locator('#avviso-tassi')).toBeVisible();
  await expect(page.locator('#avviso-tassi')).toContainText('TAEG è inferiore al TAN');
  await expect(page.locator('#res-capitale')).toHaveText('13.799,86 €');
  await expect(page.locator('#res-netto-taeg')).toHaveText('15.198,03 €');
  await expect(page.locator('#res-spese-taeg')).toHaveText('0,00 €');

  // TAEG = 0 di nuovo: l'avviso si nasconde perché la condizione richiede TAEG > 0
  await page.locator('#taeg').fill('0');
  await expect(page.locator('#avviso-tassi')).toBeHidden();

  expect(errori).toEqual([]);
});

test('Etichetta della durata in anni e mesi', async ({ page }) => {
  const errori = await apriProgramma(page);

  await page.locator('#mesi').fill('18');
  await expect(page.locator('#anni-label')).toHaveText('1 anno e 6 mesi');
  await expect(page.locator('#res-num-rate-1')).toHaveText('18 rate (1 anno e 6 mesi)');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(18);

  await page.locator('#mesi').fill('1');
  await expect(page.locator('#anni-label')).toHaveText('1 mese');
  await expect(page.locator('#res-num-rate-1')).toHaveText('1 rate (1 mese)');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(1);
  await expect(page.locator('#corpo-tabella tr').nth(0).locator('td'))
    .toHaveText(['1', '350,00 €', '348,26 €', '1,74 €', '0,00 €']);

  await page.locator('#mesi').fill('12');
  await expect(page.locator('#anni-label')).toHaveText('1 anno');
  // L'ultima rata coincide con la rata 12: non viene marcata come fine anno
  await expect(page.locator('#corpo-tabella tr.year-end')).toHaveCount(0);

  await page.locator('#mesi').fill('25');
  await expect(page.locator('#anni-label')).toHaveText('2 anni e 1 mese');
  await expect(page.locator('#res-num-rate-1')).toHaveText('25 rate (2 anni e 1 mese)');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(25);

  expect(errori).toEqual([]);
});

test('Export CSV del piano di ammortamento', async ({ page }) => {
  const errori = await apriProgramma(page);

  const contenutoIniziale = await scaricaCsv(page);
  const righeIniziali = contenutoIniziale.trim().split('\n');
  expect(righeIniziali.length).toBe(49); // intestazione + 48 rate
  expect(righeIniziali[0]).toBe('Rata;Importo Rata;Quota Capitale;Quota Interessi;Capitale Residuo');
  expect(righeIniziali[1]).toBe('1;350,00;275,48;74,52;14627,63');
  expect(righeIniziali[48]).toBe('48;350,00;348,26;1,74;0,00');

  // Il CSV riflette le modifiche ai parametri
  await page.locator('#rata').fill('500');
  const contenutoModificato = await scaricaCsv(page);
  const righeModificate = contenutoModificato.trim().split('\n');
  expect(righeModificate.length).toBe(49);
  expect(righeModificate[1]).toBe('1;500,00;393,55;106,45;20896,61');
  expect(righeModificate[48]).toBe('48;500,00;497,51;2,49;0,00');

  expect(errori).toEqual([]);
});

test('Il pulsante di stampa chiama window.print', async ({ page }) => {
  const errori = await apriProgramma(page);

  // Sostituisce la stampa reale con uno stub che conta le chiamate
  await page.evaluate(() => {
    window.__stampeChiamate = 0;
    window.print = () => { window.__stampeChiamate += 1; };
  });
  await page.getByRole('button', { name: 'Stampa / Salva PDF' }).click();
  expect(await page.evaluate(() => window.__stampeChiamate)).toBe(1);

  expect(errori).toEqual([]);
});

test('Il ricaricamento ripristina lo scenario iniziale', async ({ page }) => {
  const errori = await apriProgramma(page);

  await impostaParametri(page, { rata: 700, mesi: 36, tan: 9, taeg: 10.5 });
  await expect(page.locator('#res-rata-tan')).toHaveText('700,00 €');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(36);

  // Nessun salvataggio dello stato: al reload tornano i valori del sorgente
  await page.reload();
  await expect(page.locator('#rata')).toHaveValue('350');
  await expect(page.locator('#mesi')).toHaveValue('48');
  await expect(page.locator('#tan')).toHaveValue('6.00');
  await expect(page.locator('#taeg')).toHaveValue('6.95');
  await expect(page.locator('#anni-label')).toHaveText('4 anni');
  await expect(page.locator('#res-capitale')).toHaveText('14.903,11 €');
  await expect(page.locator('#res-saldo-tan')).toHaveText('16.800,00 €');
  await expect(page.locator('#corpo-tabella tr')).toHaveCount(48);

  expect(errori).toEqual([]);
});
