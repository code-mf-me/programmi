import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { currentPath } from '../config.mjs';

// Test ANONIMIZZATI della versione pubblicata locale.
// Tutti i valori in questo file sono SINTETICI e inventati: nel codice e nei
// commenti non compaiono letture reali, periodi reali, nomi personali, codici
// contratto/POD ne' tariffe contrattuali preimpostate.
// I risultati attesi sono calcolati con le formule del sorgente (calcola()).
// Per ripristino, coerente iniziale e export i valori vengono letti dal DOM
// a runtime oppure confrontati dinamicamente con quanto mostrato in pagina.

const URL_PROGRAMMA = currentPath('bolletta-eni');

// Scenario esplicitamente sintetico: letture inventate 1000/2000/3000 -> 1010/2020/3030
// (delta 10/20/30, totale 60 kWh), consumi inventati 25/35 kWh, tariffe inventate.
const SCENARIO = {
  letturePrecedenti: { prevF1: '1000', prevF2: '2000', prevF3: '3000' },
  lettureAttuali: { currF1: '1010', currF2: '2020', currF3: '3030' },
  consumi: { kwhMese1: '25', kwhMese2: '35' },
  tarifas: {
    dispMese1: '0.01',
    dispMese2: '0.02',
    tariffaEnergia: '0.1',
    scontoDomiciliazione: '0.001',
    quotaVarRete: '0.03',
    quotaFissaMese: '10',
    potenzaKw: '3',
    tariffaPotenza: '1.5',
    accisaKwh: '0.02',
    aliquotaIva: '10'
  }
};

const ID_INPUT = [
  'meseCorrente',
  'prevF1', 'prevF2', 'prevF3', 'currF1', 'currF2', 'currF3',
  'kwhMese1', 'kwhMese2', 'kwhSingolo', 'profiloDisp',
  'dispMese1', 'dispMese2', 'tariffaEnergia', 'scontoDomiciliazione',
  'quotaVarRete', 'quotaFissaMese', 'potenzaKw', 'tariffaPotenza',
  'accisaKwh', 'aliquotaIva'
];

const ID_OUTPUT = [
  'diffFasceBadge', 'labelConsumiBox', 'totaleKwhBadge', 'badgeMesiRiepilogo',
  'totaleBollettaDisplay', 'costoMedioDisplay',
  'outQuotaVarRete', 'outQuotaFissa', 'outQuotaPotenza', 'outAccise', 'outIva',
  'rowVenditaEnergia', 'rowReteVar', 'rowTotConsumi', 'rowQuotaFissa',
  'rowQuotaPotenza', 'rowImponibileFornitura', 'rowAccise', 'rowImponibileIva',
  'rowIva', 'rowNotaPeriodo', 'rowTotaleFinale'
];

// ---------- Helper: formule del sorgente ----------

function num(valore) {
  const n = parseFloat(valore);
  return Number.isFinite(n) ? n : 0;
}

function fmtEur(val) {
  return val.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

function fmtNum(val) {
  return val.toLocaleString('it-IT', { maximumFractionDigits: 2 });
}

function fmtMedio(val) {
  return val.toLocaleString('it-IT', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function tariffsSintetiche(override = {}) {
  const tariffs = {};
  for (const [chiave, valore] of Object.entries(SCENARIO.tarifas)) {
    tariffs[chiave] = num(valore);
  }
  return { ...tariffs, ...override };
}

// Replica di calcola() del sorgente (stesso ordine delle operazioni).
// profiloIndice segue l'ordine delle opzioni del select nel sorgente:
// 0 -> dispacciamento del mese 2, 1 -> dispacciamento del mese 1, 2 -> media dei due.
function calcolaAtteso({ mesi, kwhMese1, kwhMese2, kwhSingolo, profiloIndice, tariffs }) {
  let kwhTot = 0;
  let venditaEnergia = 0;
  let accise = 0;

  if (mesi === 2) {
    const k1 = Math.max(0, kwhMese1);
    const k2 = Math.max(0, kwhMese2);
    kwhTot = k1 + k2;
    const p1 = tariffs.tariffaEnergia - tariffs.scontoDomiciliazione + tariffs.dispMese1;
    const p2 = tariffs.tariffaEnergia - tariffs.scontoDomiciliazione + tariffs.dispMese2;
    venditaEnergia = k1 * p1 + k2 * p2;
    accise = kwhTot * tariffs.accisaKwh;
  } else {
    const k = Math.max(0, kwhSingolo);
    kwhTot = k;
    let dispScelto = tariffs.dispMese2;
    if (profiloIndice === 1) dispScelto = tariffs.dispMese1;
    if (profiloIndice === 2) dispScelto = (tariffs.dispMese1 + tariffs.dispMese2) / 2;
    const pSingolo = tariffs.tariffaEnergia - tariffs.scontoDomiciliazione + dispScelto;
    venditaEnergia = k * pSingolo;
    accise = k * tariffs.accisaKwh;
  }

  const reteVar = kwhTot * tariffs.quotaVarRete;
  const totConsumi = venditaEnergia + reteVar;
  const quotaFissa = tariffs.quotaFissaMese * mesi;
  const quotaPotenza = tariffs.potenzaKw * mesi * tariffs.tariffaPotenza;
  const imponibileFornitura = totConsumi + quotaFissa + quotaPotenza;
  const imponibileIva = imponibileFornitura + accise;
  const iva = imponibileIva * (tariffs.aliquotaIva / 100);
  const totaleBolletta = imponibileIva + iva;

  return {
    totaleKwhBadge: `Totale: ${fmtNum(kwhTot)} kWh`,
    rowVenditaEnergia: fmtEur(venditaEnergia),
    rowReteVar: fmtEur(reteVar),
    rowTotConsumi: fmtEur(totConsumi),
    rowQuotaFissa: fmtEur(quotaFissa),
    rowQuotaPotenza: fmtEur(quotaPotenza),
    rowImponibileFornitura: fmtEur(imponibileFornitura),
    rowAccise: fmtEur(accise),
    rowImponibileIva: fmtEur(imponibileIva),
    rowIva: fmtEur(iva),
    totaleBollettaDisplay: fmtEur(totaleBolletta),
    rowTotaleFinale: fmtEur(totaleBolletta),
    costoMedioDisplay: kwhTot > 0
      ? `Costo medio finito: ${fmtMedio(totaleBolletta / kwhTot)} €/kWh`
      : 'Costo medio finito: — (0 kWh)',
    rowNotaPeriodo: `Periodo: ${mesi === 2 ? '2 Mesi' : '1 Mese'} · ${fmtNum(kwhTot)} kWh`,
    outQuotaVarRete: fmtEur(reteVar),
    outQuotaFissa: fmtEur(quotaFissa),
    outQuotaPotenza: fmtEur(quotaPotenza),
    outAccise: fmtEur(accise),
    outIva: fmtEur(iva)
  };
}

// ---------- Helper: interazione con la pagina ----------

// Compila lo scenario sintetico. Ordine obbligatorio: prima le letture
// (che ricalcolano i consumi dai contatori), poi i consumi, poi le tariffe.
async function compilaScenarioSintetico(page, { periodo = null } = {}) {
  const letture = { ...SCENARIO.letturePrecedenti, ...SCENARIO.lettureAttuali };
  for (const [id, valore] of Object.entries(letture)) {
    await page.fill(`#${id}`, valore);
  }
  await page.fill('#kwhMese1', SCENARIO.consumi.kwhMese1);
  await page.fill('#kwhMese2', SCENARIO.consumi.kwhMese2);
  for (const [id, valore] of Object.entries(SCENARIO.tarifas)) {
    await page.fill(`#${id}`, valore);
  }
  if (periodo !== null) {
    await page.fill('#meseCorrente', periodo);
  }
}

// Fotografia dello stato letta dal DOM a runtime (nessun valore scritto nel test)
async function leggiStatoDaDom(page) {
  return page.evaluate(({ idInput, idOutput }) => {
    const input = {};
    for (const id of idInput) {
      const el = document.getElementById(id);
      input[id] = el ? el.value : null;
    }
    const output = {};
    for (const id of idOutput) {
      const el = document.getElementById(id);
      output[id] = el ? el.textContent : null;
    }
    const profilo = document.getElementById('profiloDisp');
    return {
      titolo: document.title,
      input,
      output,
      profiloIndice: profilo ? profilo.selectedIndex : -1,
      box2MesiVisibile: !document.getElementById('box2Mesi').classList.contains('hidden'),
      box1MeseVisibile: !document.getElementById('box1Mese').classList.contains('hidden'),
      classeBtn2Mesi: document.getElementById('btnPeriodo2Mesi').className,
      classeBtn1Mese: document.getElementById('btnPeriodo1Mese').className
    };
  }, { idInput: ID_INPUT, idOutput: ID_OUTPUT });
}

async function verificaOutput(page, atteso) {
  for (const [id, valore] of Object.entries(atteso)) {
    await expect(page.locator(`#${id}`), `output #${id}`).toHaveText(valore);
  }
}

function tariffsDaStato(stato) {
  const tariffs = {};
  for (const chiave of Object.keys(SCENARIO.tarifas)) {
    tariffs[chiave] = num(stato.input[chiave]);
  }
  return tariffs;
}

// Payload di import interamente sintetico (date e valori inventati).
const payloadImportSintetico = {
  app: 'simulatore_bolletta_plenitude',
  version: 1,
  savedAt: '2000-01-01T00:00:00.000Z',
  mesi: 1,
  meseCorrente: 'Periodo Test Import',
  contatori: { prevF1: '1000', prevF2: '2000', prevF3: '3000', currF1: '1010', currF2: '2020', currF3: '3030' },
  consumi: { kwhMese1: '25', kwhMese2: '35', kwhSingolo: '60', profiloDisp: 'media' },
  tariffe: {
    dispMese1: '0.01',
    dispMese2: '0.02',
    tariffaEnergia: '0.1',
    scontoDomiciliazione: '0.001',
    quotaVarRete: '0.03',
    quotaFissaMese: '12',
    potenzaKw: '3',
    tariffaPotenza: '1.5',
    accisaKwh: '0.02',
    aliquotaIva: '10'
  }
};

// Rileva eventuali errori JavaScript della pagina in ogni test.
test.beforeEach(async ({ page }) => {
  page.erroriJS = [];
  page.on('pageerror', (errore) => page.erroriJS.push(errore.message));
});

test.afterEach(async ({ page }) => {
  expect(page.erroriJS, 'La pagina non deve avere errori JavaScript').toEqual([]);
});

test.describe('Simulatore bolletta — versione pubblicata (test anonimizati)', () => {

  test('titolo dell\'applicazione', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await expect(page).toHaveTitle('Simulatore Bolletta Eni Plenitude');
    await expect(page.locator('h1.header-title')).toHaveText('Simulatore Bolletta Eni Plenitude');
  });

  test('output iniziali coerenti con le formule applicate ai valori letti dal DOM', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);

    // Nessun valore preimpostato scritto nel test: tutto letto a runtime
    const stato = await leggiStatoDaDom(page);
    const mesi = stato.box2MesiVisibile ? 2 : 1;
    const atteso = calcolaAtteso({
      mesi,
      kwhMese1: num(stato.input.kwhMese1),
      kwhMese2: num(stato.input.kwhMese2),
      kwhSingolo: num(stato.input.kwhSingolo),
      profiloIndice: stato.profiloIndice,
      tariffs: tariffsDaStato(stato)
    });
    await verificaOutput(page, atteso);

    // Il badge dei delta deve essere coerente con le letture lette dal DOM
    const d1 = Math.max(0, num(stato.input.currF1) - num(stato.input.prevF1));
    const d2 = Math.max(0, num(stato.input.currF2) - num(stato.input.prevF2));
    const d3 = Math.max(0, num(stato.input.currF3) - num(stato.input.prevF3));
    const badgeAtteso = `Δ F1: ${fmtNum(d1)} · F2: ${fmtNum(d2)} · F3: ${fmtNum(d3)}`;
    await expect(page.locator('#diffFasceBadge')).toHaveText(badgeAtteso);
  });

  test('scenario sintetico in modalità 2 mesi: ricalcolo completo', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);

    await expect(page.locator('#diffFasceBadge')).toHaveText('Δ F1: 10 · F2: 20 · F3: 30');
    await expect(page.locator('#kwhMese1')).toHaveValue('25');
    await expect(page.locator('#kwhMese2')).toHaveValue('35');
    await expect(page.locator('#kwhSingolo')).toHaveValue('60');

    const atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 0, tariffs: tariffsSintetiche()
    });
    await verificaOutput(page, atteso);

    // Ancoraggi sintetici (valori inventati, calcolati con le formule)
    expect(atteso.totaleKwhBadge).toBe('Totale: 60 kWh');
    expect(atteso.rowVenditaEnergia).toBe('6,89 €');
    expect(atteso.totaleBollettaDisplay).toBe('42,78 €');
    expect(atteso.costoMedioDisplay).toBe('Costo medio finito: 0,7130 €/kWh');
  });

  test('modifica di una lettura sintetica: badge, consumi e totali si aggiornano', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);

    await page.fill('#currF1', '1110'); // delta F1: 110 -> totale 160 kWh

    await expect(page.locator('#diffFasceBadge')).toHaveText('Δ F1: 110 · F2: 20 · F3: 30');
    // Il ricalcolo dai contatori riparte il totale sui due mesi: 80/80
    await expect(page.locator('#kwhMese1')).toHaveValue('80');
    await expect(page.locator('#kwhMese2')).toHaveValue('80');
    await expect(page.locator('#kwhSingolo')).toHaveValue('160');

    const atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 80, kwhMese2: 80, kwhSingolo: 160,
      profiloIndice: 0, tariffs: tariffsSintetiche()
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleKwhBadge).toBe('Totale: 160 kWh');
    expect(atteso.totaleBollettaDisplay).toBe('60,76 €');
  });

  test('delta negativa tra letture sintetiche viene azzerata', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);

    await page.fill('#currF3', '2500'); // inferiore alla lettura precedente: delta 0

    await expect(page.locator('#diffFasceBadge')).toHaveText('Δ F1: 10 · F2: 20 · F3: 0');
    await expect(page.locator('#kwhMese1')).toHaveValue('15');
    await expect(page.locator('#kwhMese2')).toHaveValue('15');

    const atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 15, kwhMese2: 15, kwhSingolo: 30,
      profiloIndice: 0, tariffs: tariffsSintetiche()
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleKwhBadge).toBe('Totale: 30 kWh');
    expect(atteso.totaleBollettaDisplay).toBe('37,31 €');
  });

  test('modalità 1 mese e profili dispacciamento (scenario sintetico)', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);

    await page.click('#btnPeriodo1Mese');
    await expect(page.locator('#btnPeriodo1Mese')).toHaveClass('btn-period active');
    await expect(page.locator('#btnPeriodo2Mesi')).toHaveClass('btn-period inactive');
    await expect(page.locator('#box1Mese')).toBeVisible();
    await expect(page.locator('#box2Mesi')).toBeHidden();
    await expect(page.locator('#labelConsumiBox')).toHaveText('Consumo Mensile (kWh)');
    await expect(page.locator('#badgeMesiRiepilogo')).toHaveText('1 Mese');

    const tariffs = tariffsSintetiche();

    // Profilo correntemente selezionato (indice 0): dispacciamento del mese 2
    let atteso = calcolaAtteso({
      mesi: 1, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 0, tariffs
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleBollettaDisplay).toBe('27,10 €');

    // Secondo profilo (indice 1): dispacciamento del mese 1
    await page.selectOption('#profiloDisp', { index: 1 });
    atteso = calcolaAtteso({
      mesi: 1, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 1, tariffs
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleBollettaDisplay).toBe('26,44 €');

    // Terzo profilo (indice 2): media dei due dispacciamenti
    await page.selectOption('#profiloDisp', { index: 2 });
    atteso = calcolaAtteso({
      mesi: 1, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 2, tariffs
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleBollettaDisplay).toBe('26,77 €');

    // Ritorno al bimestre: i consumi 25/35 sono invariati
    await page.click('#btnPeriodo2Mesi');
    await expect(page.locator('#box2Mesi')).toBeVisible();
    await expect(page.locator('#box1Mese')).toBeHidden();
    await expect(page.locator('#labelConsumiBox')).toHaveText('Consumi Bimestrali (kWh)');
    await expect(page.locator('#badgeMesiRiepilogo')).toHaveText('2 Mesi');
    atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 2, tariffs
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleBollettaDisplay).toBe('42,78 €');
  });

  test('modifica di parametri sintetici: ricalcolo immediato', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);

    await page.fill('#aliquotaIva', '22');
    let atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 0, tariffs: tariffsSintetiche({ aliquotaIva: 22 })
    });
    await verificaOutput(page, atteso);
    expect(atteso.rowIva).toBe('8,56 €');
    expect(atteso.totaleBollettaDisplay).toBe('47,45 €');

    await page.fill('#aliquotaIva', '10');
    await page.fill('#kwhMese1', '40'); // totale 75 kWh
    atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 40, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 0, tariffs: tariffsSintetiche()
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleKwhBadge).toBe('Totale: 75 kWh');
    expect(atteso.totaleBollettaDisplay).toBe('45,40 €');
  });

  test('Azzera kWh: consumi a zero, quote sintetiche invariate', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);

    await page.click('#btnZeroKwh');

    // Le letture in corso vengono allineate a quelle precedenti (sintetiche)
    await expect(page.locator('#currF1')).toHaveValue(SCENARIO.letturePrecedenti.prevF1);
    await expect(page.locator('#currF2')).toHaveValue(SCENARIO.letturePrecedenti.prevF2);
    await expect(page.locator('#currF3')).toHaveValue(SCENARIO.letturePrecedenti.prevF3);
    await expect(page.locator('#diffFasceBadge')).toHaveText('Δ F1: 0 · F2: 0 · F3: 0');
    await expect(page.locator('#kwhMese1')).toHaveValue('0');
    await expect(page.locator('#kwhMese2')).toHaveValue('0');
    await expect(page.locator('#kwhSingolo')).toHaveValue('0');

    const atteso = calcolaAtteso({
      mesi: 2, kwhMese1: 0, kwhMese2: 0, kwhSingolo: 0,
      profiloIndice: 0, tariffs: tariffsSintetiche()
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleKwhBadge).toBe('Totale: 0 kWh');
    expect(atteso.totaleBollettaDisplay).toBe('31,90 €');
    expect(atteso.costoMedioDisplay).toBe('Costo medio finito: — (0 kWh)');
  });

  test('Ripristina: torna allo stato iniziale letto dal DOM a runtime', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    const statoIniziale = await leggiStatoDaDom(page);

    // Modifiche sintetiche su più fronti
    await compilaScenarioSintetico(page);
    await page.click('#btnPeriodo1Mese');
    await page.selectOption('#profiloDisp', { index: 2 });
    const statoModificato = await leggiStatoDaDom(page);
    expect(statoModificato).not.toEqual(statoIniziale);

    await page.click('#btnResetPdf');

    // Confronto dinamico con lo stato iniziale letto dal DOM: nessun valore
    // preimpostato scritto nel test
    const statoRipristinato = await leggiStatoDaDom(page);
    expect(statoRipristinato).toEqual(statoIniziale);
  });

  test('Export JSON: file dello scenario sintetico confrontato dinamicamente con la pagina', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page, { periodo: 'Periodo Test' });

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#btnSaveFile')
    ]);
    // Nome derivato dal periodo sintetico impostato dal test
    expect(download.suggestedFilename()).toBe('bolletta_plenitude_periodo_test.json');
    const payload = JSON.parse(await readFile(await download.path(), 'utf8'));

    expect(payload.app).toBe('simulatore_bolletta_plenitude');
    expect(payload.version).toBe(1);
    expect(payload.mesi).toBe(2);
    expect(new Date(payload.savedAt).toISOString()).toBe(payload.savedAt);

    // Contenuto confrontato con i valori mostrati nella pagina (letti a runtime):
    // nessun dato reale o preimpostato compare nel test
    const stato = await leggiStatoDaDom(page);
    expect(payload.meseCorrente).toBe(stato.input.meseCorrente);
    expect(payload.contatori).toEqual({
      prevF1: stato.input.prevF1, prevF2: stato.input.prevF2, prevF3: stato.input.prevF3,
      currF1: stato.input.currF1, currF2: stato.input.currF2, currF3: stato.input.currF3
    });
    expect(payload.consumi).toEqual({
      kwhMese1: stato.input.kwhMese1,
      kwhMese2: stato.input.kwhMese2,
      kwhSingolo: stato.input.kwhSingolo,
      profiloDisp: stato.input.profiloDisp
    });
    expect(payload.tariffe).toEqual({
      dispMese1: stato.input.dispMese1,
      dispMese2: stato.input.dispMese2,
      tariffaEnergia: stato.input.tariffaEnergia,
      scontoDomiciliazione: stato.input.scontoDomiciliazione,
      quotaVarRete: stato.input.quotaVarRete,
      quotaFissaMese: stato.input.quotaFissaMese,
      potenzaKw: stato.input.potenzaKw,
      tariffaPotenza: stato.input.tariffaPotenza,
      accisaKwh: stato.input.accisaKwh,
      aliquotaIva: stato.input.aliquotaIva
    });

    // Ancoraggi sintetici (valori inventati impostati dal test)
    expect(payload.meseCorrente).toBe('Periodo Test');
    expect(payload.consumi.kwhMese1).toBe('25');
    expect(payload.consumi.kwhMese2).toBe('35');
    expect(payload.tariffe.tariffaEnergia).toBe('0.1');

    // Senza periodo il nome file usa la data odierna
    await page.fill('#meseCorrente', '');
    const [downloadSenzaPeriodo] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#btnSaveFile')
    ]);
    expect(downloadSenzaPeriodo.suggestedFilename()).toMatch(/^bolletta_plenitude_\d{4}-\d{2}-\d{2}\.json$/);
  });

  test('Import JSON: file sintetico ripristina stato, modalità e output', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);

    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.click('#btnLoadFile')
    ]);
    await fileChooser.setFiles({
      name: 'scenario_sintetico.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(payloadImportSintetico), 'utf8')
    });

    // Attesa sul valore applicativo: l'import è asincrono (FileReader)
    await expect(page.locator('#meseCorrente')).toHaveValue('Periodo Test Import');

    // Campi importati (tutti sintetici)
    await expect(page.locator('#prevF1')).toHaveValue('1000');
    await expect(page.locator('#prevF2')).toHaveValue('2000');
    await expect(page.locator('#prevF3')).toHaveValue('3000');
    await expect(page.locator('#currF1')).toHaveValue('1010');
    await expect(page.locator('#currF2')).toHaveValue('2020');
    await expect(page.locator('#currF3')).toHaveValue('3030');
    await expect(page.locator('#diffFasceBadge')).toHaveText('Δ F1: 10 · F2: 20 · F3: 30');
    await expect(page.locator('#kwhMese1')).toHaveValue('25');
    await expect(page.locator('#kwhMese2')).toHaveValue('35');
    await expect(page.locator('#kwhSingolo')).toHaveValue('60');
    await expect(page.locator('#profiloDisp')).toHaveValue('media');
    await expect(page.locator('#quotaFissaMese')).toHaveValue('12');

    // Modalità 1 mese attivata dal file
    await expect(page.locator('#btnPeriodo1Mese')).toHaveClass('btn-period active');
    await expect(page.locator('#box1Mese')).toBeVisible();
    await expect(page.locator('#box2Mesi')).toBeHidden();
    await expect(page.locator('#labelConsumiBox')).toHaveText('Consumo Mensile (kWh)');
    await expect(page.locator('#badgeMesiRiepilogo')).toHaveText('1 Mese');

    // Output attesi con le formule del sorgente (profilo medio, quota fissa 12)
    const atteso = calcolaAtteso({
      mesi: 1, kwhMese1: 25, kwhMese2: 35, kwhSingolo: 60,
      profiloIndice: 2, tariffs: tariffsSintetiche({ quotaFissaMese: 12 })
    });
    await verificaOutput(page, atteso);
    expect(atteso.totaleKwhBadge).toBe('Totale: 60 kWh');
    expect(atteso.rowQuotaFissa).toBe('12,00 €');
    expect(atteso.totaleBollettaDisplay).toBe('28,97 €');

    // Il campo file viene svuotato dopo l'import
    expect(await page.evaluate(() => document.getElementById('fileLoaderInput').value)).toBe('');
  });

  test('Import JSON non valido: alert e stato invariato', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);
    await compilaScenarioSintetico(page);
    const statoPrima = await leggiStatoDaDom(page);

    const [dialog] = await Promise.all([
      page.waitForEvent('dialog'),
      page.setInputFiles('#fileLoaderInput', {
        name: 'file_non_valido.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{ questo non è JSON', 'utf8')
      })
    ]);
    expect(dialog.message()).toBe('Il file selezionato non è valido.');
    await dialog.accept();

    // Stato invariato (confronto dinamico) e campo file svuotato
    const statoDopo = await leggiStatoDaDom(page);
    expect(statoDopo).toEqual(statoPrima);
    expect(await page.evaluate(() => document.getElementById('fileLoaderInput').value)).toBe('');
  });

  test('Stampa: il pulsante chiama window.print', async ({ page }) => {
    await page.goto(URL_PROGRAMMA);

    // Sostituisco window.print con uno stub prima del click
    await page.evaluate(() => {
      window.__printChiamate = 0;
      window.print = () => {
        window.__printChiamate += 1;
      };
    });

    await page.click('#btnPrint');

    expect(await page.evaluate(() => window.__printChiamate)).toBe(1);
  });

});
