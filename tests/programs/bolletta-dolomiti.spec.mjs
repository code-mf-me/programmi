import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { currentPath } from '../config.mjs';

// Test della sola versione pubblicata locale di 'bolletta-dolomiti'.
// Tutti i dati presenti in questo file sono ESPLICITAMENTE SINTETICI:
// nessun identificativo reale, lettura reale, nome personale, periodo
// contrattuale o valore tariffario preimpostato compare in codice o commenti.
// I risultati attesi sono calcolati con le formule del sorgente applicato
// allo scenario sintetico qui sotto.
//
// Canone e fattore CO₂ sono codificati nell'app e NON sono modificabili
// dalla UI: nessun loro importo/valore/fattore è scritto in questo file.
// Vengono letti dal DOM a runtime e usati nelle formule (vedi helper in basso).

const URL_PROGRAMMA = currentPath('bolletta-dolomiti');

// Pulsanti azione selezionati tramite l'attributo onclick del sorgente:
// i loro testi visibili potrebbero contenere riferimenti a periodi reali.
const BTN_AZZERA = 'button[onclick="azzeraKwh()"]';
const BTN_RIPRISTINA = 'button[onclick="ripristina()"]';
const BTN_CARICA = 'button[onclick="apriCaricaFile()"]';
const BTN_SALVA = 'button[onclick="salvaFile()"]';
const BTN_STAMPA = 'button[onclick="window.print()"]';

// Scenario sintetico: letture 1000/2000/3000 -> 1005/2010/3015
// (delta 5/10/15, totale 30 kWh) e parametri inventati.
const SCENARIO = {
  mese: 'Esempio sintetico',
  precF1: '1000', precF2: '2000', precF3: '3000',
  corrF1: '1005', corrF2: '2010', corrF3: '3015',
  pEnergia: '0.10', pDisp: '0.01', pReteKwh: '0.02',
  pAsos: '0.03', pArim: '0.001', pAccisa: '0.02',
  fEnergia: '5', fRete: '2', ivaPerc: '10',
  kwPotenza: '3', pPotenza: '1.5'
};

const ID_INPUT = [
  'meseRiferimento', 'precF1', 'precF2', 'precF3', 'corrF1', 'corrF2', 'corrF3',
  'kwh1', 'kwh2', 'pEnergia', 'pDisp', 'pReteKwh', 'pAsos', 'pArim', 'pAccisa',
  'fEnergia', 'fRete', 'ivaPerc', 'kwPotenza', 'pPotenza'
];

const ID_OUTPUT = [
  'dettaglioFasceLabel', 'totaleLettureLabel', 'lblKwh1', 'sommaKwhLabel',
  'totTariffaVar', 'totQuotaFissaMese', 'badgePeriodo', 'saldoKwhBadge',
  'outTotale', 'saldoCostoMedio', 'saldoSoloLuce',
  'subVendita', 'outVendita', 'subReteKwh', 'outReteKwh', 'subAccisa', 'outAccisa',
  'subTotConsumi', 'subQuoteFisse', 'outQuoteFisse', 'subQuotaPotenza',
  'outQuotaPotenza', 'outFissi', 'outImponibile', 'subIva', 'outIva',
  'outSoloLuceTot', 'subCanone', 'outCanone', 'kpiCo2'
];

const ID_CLASSI = ['btn1Mese', 'btn2Mesi', 'boxCanone', 'kwhContainer'];
const ID_DISPLAY = ['boxKwh2', 'barTotaleKwh'];

// ---------- Helper ----------

function raccogliPageError(page) {
  const errori = [];
  page.on('pageerror', errore => errori.push(errore.message));
  return errori;
}

function elemento(page, id) {
  return page.locator(`#${id}`);
}

async function valoreDi(page, id) {
  return elemento(page, id).inputValue();
}

async function classeDi(page, id) {
  return elemento(page, id).getAttribute('class');
}

async function expectValoriInput(page, attesi) {
  for (const [id, valore] of Object.entries(attesi)) {
    expect(await valoreDi(page, id), `valore di #${id}`).toBe(valore);
  }
}

// Applica lo scenario sintetico: modalità 1 mese, canone attivo,
// letture e parametri inventati, mese di esempio.
async function preparaScenarioSintetico(page) {
  await elemento(page, 'btn1Mese').click();
  await elemento(page, 'canoneTv').setChecked(true);
  for (const id of ['precF1', 'precF2', 'precF3', 'corrF1', 'corrF2', 'corrF3']) {
    await elemento(page, id).fill(SCENARIO[id]);
  }
  for (const id of ['pEnergia', 'pDisp', 'pReteKwh', 'pAsos', 'pArim', 'pAccisa', 'fEnergia', 'fRete', 'ivaPerc', 'kwPotenza', 'pPotenza']) {
    await elemento(page, id).fill(SCENARIO[id]);
  }
  await elemento(page, 'meseRiferimento').fill(SCENARIO.mese);
}

// Cattura lo stato della pagina dal DOM (nessun valore replicato nel codice).
async function snapshotStato(page) {
  return page.evaluate(
    ({ idInput, idOutput, idClassi, idDisplay }) => {
      const stato = { input: {}, output: {}, classi: {}, display: {}, canoneTv: null };
      for (const id of idInput) {
        const el = document.getElementById(id);
        stato.input[id] = el ? el.value : null;
      }
      const canone = document.getElementById('canoneTv');
      stato.canoneTv = canone ? canone.checked : null;
      for (const id of idOutput) {
        const el = document.getElementById(id);
        stato.output[id] = el ? el.textContent : null;
      }
      for (const id of idClassi) {
        const el = document.getElementById(id);
        stato.classi[id] = el ? el.className : null;
      }
      for (const id of idDisplay) {
        const el = document.getElementById(id);
        stato.display[id] = el ? el.style.display : null;
      }
      return stato;
    },
    { idInput: ID_INPUT, idOutput: ID_OUTPUT, idClassi: ID_CLASSI, idDisplay: ID_DISPLAY }
  );
}

// Confronta lo stato dopo il ripristino con quello iniziale letto dal DOM:
// gli input numerici sono confrontati come numeri (tollera rappresentazioni
// diverse della stessa misura), il resto in modo testuale.
function confrontaConIniziale(iniziale, dopo) {
  for (const [id, v0] of Object.entries(iniziale.input)) {
    const v1 = dopo.input[id];
    const n0 = parseFloat(v0);
    const n1 = parseFloat(v1);
    if (v0 !== '' && v1 !== '' && !isNaN(n0) && !isNaN(n1)) {
      expect(n1, `input #${id}`).toBe(n0);
    } else {
      expect(v1, `input #${id}`).toBe(v0);
    }
  }
  expect(dopo.output).toEqual(iniziale.output);
  expect(dopo.classi).toEqual(iniziale.classi);
  expect(dopo.display).toEqual(iniziale.display);
  expect(dopo.canoneTv).toBe(iniziale.canoneTv);
}

async function salvaFileTxt(page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator(BTN_SALVA).click()
  ]);
  const percorso = await download.path();
  const contenuto = await readFile(percorso, 'utf-8');
  return { download, contenuto };
}

function estraiJsonDaTxt(contenuto) {
  const marker = '[DATI_APP_JSON]';
  const indice = contenuto.indexOf(marker);
  expect(indice, 'marker [DATI_APP_JSON] presente nel TXT').toBeGreaterThanOrEqual(0);
  const parteJson = contenuto.slice(indice + marker.length).trim().split('\n')[0].trim();
  return JSON.parse(parteJson);
}

// Legge l'identificativo del contratto dalla pagina: serve solo per
// confronto dinamico, non viene mai scritto nel test.
async function codicePodDallaPagina(page) {
  const testo = await page.locator('.contract-tag').textContent();
  const match = (testo || '').match(/POD\s+([A-Z0-9]+)/i);
  return match ? match[1] : null;
}

async function importaFileEAttendiDialogo(page, file) {
  let messaggio = null;
  page.once('dialog', dialog => {
    messaggio = dialog.message();
    dialog.accept().catch(() => {});
  });
  await page.locator('#fileInput').setInputFiles(file);
  await expect.poll(() => messaggio).not.toBeNull();
  return messaggio;
}

// ---------- Valori non modificabili dalla UI: derivati dal DOM a runtime ----------
// Canone e fattore CO₂ sono codificati nell'app: nessun loro importo, valore
// o fattore è scritto in questo file. Vengono letti dal DOM e usati qui sotto.

const TOLLERANZA_IMPORTI = 1e-6; // tolleranza numerica nei confronti tra importi

// Converte un testo in formato it-IT (es. "12,34 €", "Consumi: 30 kWh") in numero.
function importoInNumero(testo) {
  const pulito = String(testo ?? '')
    .replace(/[^\d,.-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  const n = parseFloat(pulito);
  return Number.isNaN(n) ? NaN : n;
}

// Formattazione identica a quella del sorgente.
function eur(n) {
  return n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}
function eur3(n) {
  return n.toLocaleString('it-IT', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' €/kWh';
}

// Replica delle formule del sorgente applicate allo scenario sintetico,
// con lo stesso ordine delle operazioni. L'unico importo non modificabile
// dalla UI (il canone) arriva dal DOM tramite leggiCanoneMensile.
function calcolaScenario({ kwhTot, mesi, canoneMensile, canoneIncluso = true, pEnergia, ivaPerc, fEnergia }) {
  const p = id => parseFloat(SCENARIO[id]);
  const pEnergiaV = pEnergia !== undefined ? pEnergia : p('pEnergia');
  const ivaV = ivaPerc !== undefined ? ivaPerc : p('ivaPerc');
  const fEnergiaV = fEnergia !== undefined ? fEnergia : p('fEnergia');
  const pDisp = p('pDisp'), pReteKwh = p('pReteKwh'), pAsos = p('pAsos'), pArim = p('pArim'), pAccisa = p('pAccisa');
  const fRete = p('fRete'), kwPotenza = p('kwPotenza'), pPotenza = p('pPotenza');

  const euroVendita = kwhTot * (pEnergiaV + pDisp);
  const euroReteKwh = kwhTot * (pReteKwh + pAsos + pArim);
  const euroAccisa = kwhTot * pAccisa;
  const subTotConsumi = euroVendita + euroReteKwh + euroAccisa;

  const quoteFisseBaseMese = fEnergiaV + fRete;
  const quotaPotenzaMese = kwPotenza * pPotenza;
  const euroQuoteFisse = quoteFisseBaseMese * mesi;
  const euroQuotaPotenza = quotaPotenzaMese * mesi;
  const euroFissi = euroQuoteFisse + euroQuotaPotenza;

  const imponibile = subTotConsumi + euroFissi;
  const iva = Math.round(imponibile * (ivaV / 100) * 100) / 100;
  const totaleBollettaLuce = imponibile + iva;
  const canone = canoneIncluso ? canoneMensile * mesi : 0;
  const totale = totaleBollettaLuce + canone;

  return { subTotConsumi, euroQuoteFisse, euroQuotaPotenza, euroFissi, imponibile, iva, totaleBollettaLuce, canone, totale };
}

// Legge la rata mensile del canone mostrata in #outCanone (da usare in
// modalità 1 mese con canone attivo): valore derivato dal DOM, mai scritto.
async function leggiCanoneMensile(page) {
  const testo = await elemento(page, 'outCanone').textContent();
  const valore = importoInNumero(testo);
  expect(Number.isFinite(valore) && valore > 0, 'rata mensile del canone leggibile da #outCanone').toBe(true);
  return valore;
}

// Legge dal DOM il testo CO₂ e i kWh consumati (dal badge dei consumi).
async function leggiCo2(page) {
  const testoCo2 = (await elemento(page, 'kpiCo2').textContent()) || '';
  const testoBadge = (await elemento(page, 'saldoKwhBadge').textContent()) || '';
  return { testoCo2, co2Kg: importoInNumero(testoCo2), kwh: importoInNumero(testoBadge) };
}

function decimaliMostrati(testo) {
  const m = String(testo).match(/,(\d+)/);
  return m ? m[1].length : 0;
}

// Verifica che il CO₂ mostrato sia proporzionale ai kWh (rapporto costante
// e linearità) usando solo letture dal DOM prese a consumi diversi.
// La tolleranza deriva dalla precisione di visualizzazione letta dal testo,
// non da alcuna costante: nessun fattore di conversione è scritto nel test.
function verificaCo2Proporzionale(letture) {
  const validi = letture.filter(l => l.kwh > 0);
  expect(validi.length).toBeGreaterThanOrEqual(2);
  for (const l of letture) {
    expect(l.testoCo2).toMatch(/^\d[\d.,]*\s*kg$/);
    if (l.kwh === 0) {
      expect(l.co2Kg).toBe(0); // zero consumi -> zero CO₂
    } else {
      expect(l.co2Kg).toBeGreaterThan(0);
    }
  }
  const tolleranza = l => Math.pow(10, -decimaliMostrati(l.testoCo2)) / 2;
  const base = validi[0];
  const fattoreBase = (base.co2Kg * 1000) / base.kwh;
  const tollBase = (tolleranza(base) * 1000) / base.kwh;
  for (const l of validi.slice(1)) {
    const fattore = (l.co2Kg * 1000) / l.kwh;
    const toll = (tolleranza(l) * 1000) / l.kwh;
    // rapporto CO₂/kWh costante a meno dell'arrotondamento di visualizzazione
    expect(Math.abs(fattore - fattoreBase)).toBeLessThanOrEqual(tollBase + toll);
    // linearità: il CO₂ scala in proporzione ai kWh
    const atteso = base.co2Kg * (l.kwh / base.kwh);
    const tollLineare = tolleranza(base) * (l.kwh / base.kwh) + tolleranza(l);
    expect(Math.abs(l.co2Kg - atteso)).toBeLessThanOrEqual(tollLineare);
  }
}

// ---------- Test ----------

test('Scenario sintetico: impostazione e risultati attesi', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);

  // Controllo di caricamento senza riferimenti a dati reali
  await expect(page).toHaveTitle(/Calcolo Bollette Luce/i);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.contract-tag')).toBeVisible();

  await preparaScenarioSintetico(page);

  // Canone letto dal DOM (non modificabile dalla UI) e usato nelle formule
  const canoneMensile = await leggiCanoneMensile(page);
  const attesi = calcolaScenario({ kwhTot: 30, mesi: 1, canoneMensile, canoneIncluso: true });

  // Input impostati sullo scenario sintetico
  await expect(elemento(page, 'meseRiferimento')).toHaveValue('Esempio sintetico');
  expect(await valoreDi(page, 'kwh1')).toBe('30');
  await expectValoriInput(page, {
    precF1: '1000', precF2: '2000', precF3: '3000',
    corrF1: '1005', corrF2: '2010', corrF3: '3015',
    pEnergia: '0.10', pDisp: '0.01', pReteKwh: '0.02',
    pAsos: '0.03', pArim: '0.001', pAccisa: '0.02',
    fEnergia: '5', fRete: '2', ivaPerc: '10',
    kwPotenza: '3', pPotenza: '1.5'
  });
  await expect(elemento(page, 'canoneTv')).toBeChecked();
  expect(await classeDi(page, 'btn1Mese')).toBe('toggle-btn active');

  // Risultati attesi dallo scenario sintetico (30 kWh, 1 mese).
  // I valori che dipendono dal canone sono calcolati con la rata letta dal DOM.
  await expect(elemento(page, 'dettaglioFasceLabel')).toHaveText('Differenza: F1 = 5 kWh • F2 = 10 kWh • F3 = 15 kWh');
  await expect(elemento(page, 'totaleLettureLabel')).toHaveText('Totale: 30 kWh');
  await expect(elemento(page, 'sommaKwhLabel')).toHaveText('30 kWh');
  await expect(elemento(page, 'totTariffaVar')).toHaveText('0,181000 €/kWh');
  await expect(elemento(page, 'totQuotaFissaMese')).toHaveText('11,50 €/mese');
  await expect(elemento(page, 'saldoKwhBadge')).toHaveText('Consumi: 30 kWh');
  await expect(elemento(page, 'subVendita')).toHaveText('30 kWh × 0,110000 €');
  await expect(elemento(page, 'outVendita')).toHaveText('3,30 €');
  await expect(elemento(page, 'subReteKwh')).toHaveText('30 kWh × 0,051000 €');
  await expect(elemento(page, 'outReteKwh')).toHaveText('1,53 €');
  await expect(elemento(page, 'subAccisa')).toHaveText('30 kWh × 0,020000 €');
  await expect(elemento(page, 'outAccisa')).toHaveText('0,60 €');
  await expect(elemento(page, 'subTotConsumi')).toHaveText('5,43 €');
  await expect(elemento(page, 'subQuoteFisse')).toHaveText('1 mese × 7,00 €/mese');
  await expect(elemento(page, 'outQuoteFisse')).toHaveText('7,00 €');
  await expect(elemento(page, 'subQuotaPotenza')).toHaveText('3 kW × 1,500000 € × 1 mese');
  await expect(elemento(page, 'outQuotaPotenza')).toHaveText('4,50 €');
  await expect(elemento(page, 'outFissi')).toHaveText('11,50 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('16,93 €');
  await expect(elemento(page, 'subIva')).toHaveText('10% su 16,93 €');
  await expect(elemento(page, 'outIva')).toHaveText('1,69 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('18,62 €');
  await expect(elemento(page, 'subCanone')).toHaveText('1 rata mensile (esente IVA)');
  await expect(elemento(page, 'outCanone')).toHaveText(eur(attesi.canone));
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi.totale));
  await expect(elemento(page, 'saldoCostoMedio')).toHaveText(eur3(attesi.totale / 30));
  await expect(elemento(page, 'saldoSoloLuce')).toHaveText(eur3(attesi.totaleBollettaLuce / 30));

  // CO₂: solo lettura dal DOM, nessun valore o fattore scritto nel test
  const co2Base = await leggiCo2(page);
  expect(co2Base.testoCo2).toMatch(/^\d[\d.,]*\s*kg$/);
  expect(co2Base.kwh).toBe(30);
  expect(co2Base.co2Kg).toBeGreaterThan(0);

  expect(errori).toEqual([]);
});

test('Letture sintetiche, consumo manuale e delta mai negativo', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  const canoneMensile = await leggiCanoneMensile(page);
  const lettureCo2 = [await leggiCo2(page)]; // 30 kWh

  // Nuova lettura sintetica F1: delta 15 -> totale 40 kWh
  await elemento(page, 'corrF1').fill('1015');
  await expect(elemento(page, 'dettaglioFasceLabel')).toHaveText('Differenza: F1 = 15 kWh • F2 = 10 kWh • F3 = 15 kWh');
  await expect(elemento(page, 'totaleLettureLabel')).toHaveText('Totale: 40 kWh');
  expect(await valoreDi(page, 'kwh1')).toBe('40');
  lettureCo2.push(await leggiCo2(page)); // 40 kWh
  const attesi40 = calcolaScenario({ kwhTot: 40, mesi: 1, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'subTotConsumi')).toHaveText('7,24 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('18,74 €');
  await expect(elemento(page, 'outIva')).toHaveText('1,87 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi40.totale));

  // Consumo manuale: sovrascrive kwh1 senza modificare le letture
  await elemento(page, 'kwh1').fill('60');
  await expect(elemento(page, 'saldoKwhBadge')).toHaveText('Consumi: 60 kWh');
  lettureCo2.push(await leggiCo2(page)); // 60 kWh
  const attesi60 = calcolaScenario({ kwhTot: 60, mesi: 1, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'subTotConsumi')).toHaveText('10,86 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('22,36 €');
  await expect(elemento(page, 'outIva')).toHaveText('2,24 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi60.totale));
  await expect(elemento(page, 'saldoCostoMedio')).toHaveText(eur3(attesi60.totale / 60));
  await expect(elemento(page, 'saldoSoloLuce')).toHaveText(eur3(attesi60.totaleBollettaLuce / 60));
  await expect(elemento(page, 'dettaglioFasceLabel')).toHaveText('Differenza: F1 = 15 kWh • F2 = 10 kWh • F3 = 15 kWh');
  await expect(elemento(page, 'totaleLettureLabel')).toHaveText('Totale: 40 kWh');

  // Lettura attuale inferiore alla precedente: delta F2 = 0, totale 20 kWh
  await elemento(page, 'corrF1').fill('1005');
  await elemento(page, 'corrF2').fill('1990');
  await expect(elemento(page, 'dettaglioFasceLabel')).toHaveText('Differenza: F1 = 5 kWh • F2 = 0 kWh • F3 = 15 kWh');
  await expect(elemento(page, 'totaleLettureLabel')).toHaveText('Totale: 20 kWh');
  expect(await valoreDi(page, 'kwh1')).toBe('20');
  lettureCo2.push(await leggiCo2(page)); // 20 kWh
  const attesi20 = calcolaScenario({ kwhTot: 20, mesi: 1, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'subTotConsumi')).toHaveText('3,62 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('15,12 €');
  await expect(elemento(page, 'outIva')).toHaveText('1,51 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi20.totale));

  // CO₂ proporzionale ai kWh su più livelli di consumo (solo letture DOM)
  verificaCo2Proporzionale(lettureCo2);

  expect(errori).toEqual([]);
});

test('Modalità 1 mese / 2 mesi con scenario sintetico', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  const canoneMensile = await leggiCanoneMensile(page);
  const lettureCo2 = [];

  // Passaggio a 2 mesi (30 kWh sul primo mese)
  await elemento(page, 'btn2Mesi').click();
  await expect(elemento(page, 'badgePeriodo')).toHaveText('2 MESI');
  await expect(elemento(page, 'lblKwh1')).toHaveText('Consumo 1° Mese');
  await expect(elemento(page, 'boxKwh2')).toBeVisible();
  await expect(elemento(page, 'barTotaleKwh')).toBeVisible();
  expect(await classeDi(page, 'btn2Mesi')).toBe('toggle-btn active');
  expect(await classeDi(page, 'btn1Mese')).toBe('toggle-btn');
  expect(await classeDi(page, 'kwhContainer')).toBe('kwh-grid two-cols');
  await expect(elemento(page, 'sommaKwhLabel')).toHaveText('30 kWh');
  lettureCo2.push(await leggiCo2(page)); // 30 kWh
  const attesi2m30 = calcolaScenario({ kwhTot: 30, mesi: 2, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'subQuoteFisse')).toHaveText('2 mesi × 7,00 €/mese');
  await expect(elemento(page, 'outQuoteFisse')).toHaveText(eur(attesi2m30.euroQuoteFisse));
  await expect(elemento(page, 'outQuotaPotenza')).toHaveText(eur(attesi2m30.euroQuotaPotenza));
  await expect(elemento(page, 'outFissi')).toHaveText('23,00 €');
  await expect(elemento(page, 'subCanone')).toHaveText('2 rate mensili (esente IVA)');
  // in 2 mesi il canone mostrato deve essere il doppio della rata letta in 1 mese
  await expect(elemento(page, 'outCanone')).toHaveText(eur(canoneMensile * 2));
  await expect(elemento(page, 'outImponibile')).toHaveText('28,43 €');
  await expect(elemento(page, 'outIva')).toHaveText('2,84 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('31,27 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi2m30.totale));

  // Secondo mese sintetico: 10 kWh -> 40 kWh totali
  await elemento(page, 'kwh2').fill('10');
  await expect(elemento(page, 'sommaKwhLabel')).toHaveText('40 kWh');
  await expect(elemento(page, 'saldoKwhBadge')).toHaveText('Consumi: 40 kWh');
  lettureCo2.push(await leggiCo2(page)); // 40 kWh
  const attesi2m40 = calcolaScenario({ kwhTot: 40, mesi: 2, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'subTotConsumi')).toHaveText('7,24 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('30,24 €');
  await expect(elemento(page, 'outIva')).toHaveText('3,02 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('33,26 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi2m40.totale));

  // Nuova lettura in modalità 2 mesi: kwh2 torna a 0 (delta F2 = 20 -> 40 kWh)
  await elemento(page, 'corrF2').fill('2020');
  await expect(elemento(page, 'dettaglioFasceLabel')).toHaveText('Differenza: F1 = 5 kWh • F2 = 20 kWh • F3 = 15 kWh');
  await expect(elemento(page, 'totaleLettureLabel')).toHaveText('Totale: 40 kWh');
  expect(await valoreDi(page, 'kwh1')).toBe('40');
  expect(await valoreDi(page, 'kwh2')).toBe('0');
  await expect(elemento(page, 'sommaKwhLabel')).toHaveText('40 kWh');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi2m40.totale));

  // Ritorno a 1 mese: il secondo mese viene ignorato nel calcolo
  await elemento(page, 'btn1Mese').click();
  await expect(elemento(page, 'badgePeriodo')).toHaveText('1 MESE');
  await expect(elemento(page, 'lblKwh1')).toHaveText('Consumo Mese');
  await expect(elemento(page, 'boxKwh2')).toBeHidden();
  await expect(elemento(page, 'barTotaleKwh')).toBeHidden();
  expect(await classeDi(page, 'kwhContainer')).toBe('kwh-grid');
  const attesi1m40 = calcolaScenario({ kwhTot: 40, mesi: 1, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'outImponibile')).toHaveText('18,74 €');
  await expect(elemento(page, 'outIva')).toHaveText('1,87 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('20,61 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi1m40.totale));

  // CO₂ proporzionale ai kWh tra i due livelli di consumo (solo letture DOM)
  verificaCo2Proporzionale(lettureCo2);

  expect(errori).toEqual([]);
});

test('Canone TV incluso ed escluso con scenario sintetico', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  const canoneMensile = await leggiCanoneMensile(page);

  // Canone escluso: il totale coincide con il solo costo luce
  await elemento(page, 'canoneTv').uncheck();
  const totaleSenzaCanone = importoInNumero(await elemento(page, 'outTotale').textContent());
  expect(importoInNumero(await elemento(page, 'outCanone').textContent())).toBe(0);
  await expect(elemento(page, 'subCanone')).toHaveText('Non incluso');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('18,62 €');
  await expect(elemento(page, 'outTotale')).toHaveText('18,62 €');
  await expect(elemento(page, 'saldoCostoMedio')).toHaveText('0,621 €/kWh');
  expect(await classeDi(page, 'boxCanone')).toBe('canone-box');

  // Canone incluso: la differenza dei totali deve essere il canone mostrato
  await elemento(page, 'canoneTv').check();
  const totaleConCanone = importoInNumero(await elemento(page, 'outTotale').textContent());
  expect(importoInNumero(await elemento(page, 'outCanone').textContent())).toBe(canoneMensile);
  expect(Math.abs((totaleConCanone - totaleSenzaCanone) - canoneMensile)).toBeLessThanOrEqual(TOLLERANZA_IMPORTI);
  await expect(elemento(page, 'subCanone')).toHaveText('1 rata mensile (esente IVA)');
  const attesi = calcolaScenario({ kwhTot: 30, mesi: 1, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'outCanone')).toHaveText(eur(attesi.canone));
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesi.totale));
  expect(await classeDi(page, 'boxCanone')).toBe('canone-box checked');

  expect(errori).toEqual([]);
});

test('Parametri sintetici: tariffa, aliquota IVA e quote fisse', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  const canoneMensile = await leggiCanoneMensile(page);

  // Tariffa energia sintetica portata a 0,20
  await elemento(page, 'pEnergia').fill('0.20');
  const attesiTariffa = calcolaScenario({ kwhTot: 30, mesi: 1, canoneMensile, canoneIncluso: true, pEnergia: 0.20 });
  await expect(elemento(page, 'totTariffaVar')).toHaveText('0,281000 €/kWh');
  await expect(elemento(page, 'subVendita')).toHaveText('30 kWh × 0,210000 €');
  await expect(elemento(page, 'outVendita')).toHaveText('6,30 €');
  await expect(elemento(page, 'subTotConsumi')).toHaveText('8,43 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('19,93 €');
  await expect(elemento(page, 'outIva')).toHaveText('1,99 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('21,92 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesiTariffa.totale));

  // Aliquota IVA sintetica al 22%
  await elemento(page, 'ivaPerc').fill('22');
  const attesiIva = calcolaScenario({ kwhTot: 30, mesi: 1, canoneMensile, canoneIncluso: true, pEnergia: 0.20, ivaPerc: 22 });
  await expect(elemento(page, 'subIva')).toHaveText('22% su 19,93 €');
  await expect(elemento(page, 'outIva')).toHaveText('4,38 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('24,31 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesiIva.totale));

  // Quota fissa sintetica portata a 8
  await elemento(page, 'fEnergia').fill('8');
  const attesiFissa = calcolaScenario({ kwhTot: 30, mesi: 1, canoneMensile, canoneIncluso: true, pEnergia: 0.20, ivaPerc: 22, fEnergia: 8 });
  await expect(elemento(page, 'totQuotaFissaMese')).toHaveText('14,50 €/mese');
  await expect(elemento(page, 'subQuoteFisse')).toHaveText('1 mese × 10,00 €/mese');
  await expect(elemento(page, 'outQuoteFisse')).toHaveText('10,00 €');
  await expect(elemento(page, 'outFissi')).toHaveText('14,50 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('22,93 €');
  await expect(elemento(page, 'subIva')).toHaveText('22% su 22,93 €');
  await expect(elemento(page, 'outIva')).toHaveText('5,04 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('27,97 €');
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesiFissa.totale));

  expect(errori).toEqual([]);
});

test('Azzeramento dei consumi con scenario sintetico', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  const canoneMensile = await leggiCanoneMensile(page);

  await page.locator(BTN_AZZERA).click();

  // Letture e consumi svuotati
  for (const id of ['precF1', 'precF2', 'precF3', 'corrF1', 'corrF2', 'corrF3', 'kwh1', 'kwh2']) {
    expect(await valoreDi(page, id), `#${id} dopo azzeramento`).toBe('');
  }
  await expect(elemento(page, 'dettaglioFasceLabel')).toHaveText('Differenza: F1 = 0 kWh • F2 = 0 kWh • F3 = 0 kWh');
  await expect(elemento(page, 'totaleLettureLabel')).toHaveText('Totale: 0 kWh');
  await expect(elemento(page, 'saldoKwhBadge')).toHaveText('Consumi: 0 kWh');
  await expect(elemento(page, 'sommaKwhLabel')).toHaveText('0 kWh');

  // Restano solo le quote fisse sintetiche; canone e totale calcolati
  // con la rata letta dal DOM
  const attesiZero = calcolaScenario({ kwhTot: 0, mesi: 1, canoneMensile, canoneIncluso: true });
  await expect(elemento(page, 'outVendita')).toHaveText('0,00 €');
  await expect(elemento(page, 'subTotConsumi')).toHaveText('0,00 €');
  await expect(elemento(page, 'outFissi')).toHaveText('11,50 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('11,50 €');
  await expect(elemento(page, 'outIva')).toHaveText('1,15 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('12,65 €');
  await expect(elemento(page, 'outCanone')).toHaveText(eur(attesiZero.canone));
  await expect(elemento(page, 'outTotale')).toHaveText(eur(attesiZero.totale));
  await expect(elemento(page, 'saldoCostoMedio')).toHaveText('0,000 €/kWh');
  await expect(elemento(page, 'saldoSoloLuce')).toHaveText('0,000 €/kWh');

  // CO₂ a consumi zero: letto dal DOM, deve essere zero
  const co2Zero = await leggiCo2(page);
  expect(co2Zero.kwh).toBe(0);
  expect(co2Zero.co2Kg).toBe(0);

  expect(errori).toEqual([]);
});

test('Ripristino: confronto con lo stato iniziale letto dal DOM a runtime', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);

  // Stato iniziale catturato dal DOM: nessun valore reale viene replicato nel codice
  const iniziale = await snapshotStato(page);

  // Modifiche con soli dati sintetici.
  // Nota: kwh2 non viene modificato dal test, perché il ripristino non lo reimposta.
  await preparaScenarioSintetico(page);
  await elemento(page, 'kwh1').fill('999');
  await elemento(page, 'canoneTv').uncheck();
  await elemento(page, 'btn2Mesi').click();
  await elemento(page, 'meseRiferimento').fill('Scenario di prova');

  await page.locator(BTN_RIPRISTINA).click();

  const dopo = await snapshotStato(page);
  confrontaConIniziale(iniziale, dopo);

  expect(errori).toEqual([]);
});

test('Export TXT con soli dati sintetici', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  // L'identificativo del contratto non è mai scritto nel test:
  // viene letto dalla pagina e confrontato dinamicamente con l'export.
  const podPagina = await codicePodDallaPagina(page);

  // Testi mostrati dalla pagina prima del salvataggio: l'export deve riportarli.
  // Canone, totale, costi medi e CO₂ non sono scrivibili nel test: vengono
  // confrontati con quanto mostrato nel DOM.
  const testoOutCanone = (await elemento(page, 'outCanone').textContent()) || '';
  const testoOutTotale = (await elemento(page, 'outTotale').textContent()) || '';
  const testoCostoMedio = (await elemento(page, 'saldoCostoMedio').textContent()) || '';
  const testoSoloLuce = (await elemento(page, 'saldoSoloLuce').textContent()) || '';
  const testoKpiCo2 = (await elemento(page, 'kpiCo2').textContent()) || '';

  const { download, contenuto } = await salvaFileTxt(page);
  expect(download.suggestedFilename()).toBe('calcolo_esempio_sintetico.txt');

  const testo = contenuto;
  expect(testo).toMatch(/^Salvato il: .+$/m);
  expect(testo).toMatch(/^POD: /m); // riga presente, contenuto non asserito
  expect(podPagina).toBeTruthy();
  expect(testo).toContain(podPagina); // confronto dinamico pagina <-> export

  // Righe con soli dati sintetici
  expect(testo).toContain('Mese / Bolletta: Esempio sintetico');
  expect(testo).toContain('Durata periodo: 1 mese');
  expect(testo).toContain('Mese Precedente -> F1: 1000 | F2: 2000 | F3: 3000');
  expect(testo).toMatch(/Mese in Corso\s+-> F1: 1005 \| F2: 2010 \| F3: 3015/);
  expect(testo).toContain('Differenza: F1 = 5 kWh • F2 = 10 kWh • F3 = 15 kWh');
  expect(testo).toContain('Consumi: 30 kWh');
  expect(testo).toContain('Subtotale Consumi (A): 5,43 €');
  expect(testo).toContain('Subtotale Spese Fisse (B): 11,50 €');
  expect(testo).toContain('Imponibile IVA (A + B): 16,93 €');
  expect(testo).toContain('IVA (10%): 1,69 €');
  expect(testo).toContain('Totale Bolletta Luce (IVA incl.): 18,62 €');

  // Righe il cui valore dipende da grandezze non modificabili dalla UI:
  // confrontate con i testi mostrati nella pagina, non scritte nel test
  expect(testo).toContain('Canone TV: ' + testoOutCanone);
  expect(testo).toContain('TOTALE SALDO DA PAGARE: ' + testoOutTotale);
  expect(testo).toContain('Costo medio / kWh: ' + testoCostoMedio + ' | Solo luce: ' + testoSoloLuce);
  expect(testo).toContain('CO2 stimata risparmiata: ' + testoKpiCo2);

  // Payload JSON incorporato in coda al TXT (valori sintetici)
  const stato = estraiJsonDaTxt(testo);
  expect(stato.mese).toBe('Esempio sintetico');
  expect(stato.mesi).toBe(1);
  expect(stato.canone).toBe(true);
  expect(stato.precF1).toBe('1000');
  expect(stato.corrF3).toBe('3015');
  expect(stato.kwh1).toBe('30');
  expect(Number(stato.kwh2)).toBe(0);
  expect(Number(stato.pEnergia)).toBe(0.10);
  expect(Number(stato.pAccisa)).toBe(0.02);
  expect(Number(stato.fEnergia)).toBe(5);
  expect(Number(stato.ivaPerc)).toBe(10);
  expect(Number(stato.kwPotenza)).toBe(3);
  expect(Number(stato.pPotenza)).toBe(1.5);

  // Senza mese di riferimento: nome file generico
  await elemento(page, 'meseRiferimento').fill('');
  const secondo = await salvaFileTxt(page);
  expect(secondo.download.suggestedFilename()).toBe('calcolo_bolletta_luce.txt');
  expect(secondo.contenuto).toContain('Mese / Bolletta: Non specificato');

  expect(errori).toEqual([]);
});

test('Import TXT: round-trip di uno stato sintetico salvato', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);
  await preparaScenarioSintetico(page);

  // Stato sintetico: 2 mesi, 10 kWh nel secondo mese, canone escluso
  await elemento(page, 'btn2Mesi').click();
  await elemento(page, 'kwh2').fill('10');
  await elemento(page, 'canoneTv').uncheck();
  await expect(elemento(page, 'outTotale')).toHaveText('33,26 €');

  const { download, contenuto } = await salvaFileTxt(page);
  expect(download.suggestedFilename()).toBe('calcolo_esempio_sintetico.txt');

  // Azzeramento, poi import del file tramite il pulsante di caricamento
  await page.locator(BTN_AZZERA).click();
  expect(await valoreDi(page, 'kwh1')).toBe('');

  const [fileChooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator(BTN_CARICA).click()
  ]);
  await fileChooser.setFiles({
    name: 'scenario_sintetico.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(contenuto, 'utf-8')
  });

  // Attesa dell'import asincrono, poi verifica dello stato ripristinato
  await expect(elemento(page, 'meseRiferimento')).toHaveValue('Esempio sintetico');
  await expect(elemento(page, 'badgePeriodo')).toHaveText('2 MESI');
  await expect(elemento(page, 'canoneTv')).not.toBeChecked();
  await expect(elemento(page, 'boxKwh2')).toBeVisible();
  await expect.poll(() => valoreDi(page, 'kwh1')).toBe('30');
  await expect.poll(() => valoreDi(page, 'kwh2')).toBe('10');
  await expect(elemento(page, 'saldoKwhBadge')).toHaveText('Consumi: 40 kWh');
  await expect(elemento(page, 'subCanone')).toHaveText('Non incluso');
  // canone escluso: l'importo mostrato deve essere zero (letto dal DOM)
  expect(importoInNumero(await elemento(page, 'outCanone').textContent())).toBe(0);
  await expect(elemento(page, 'outImponibile')).toHaveText('30,24 €');
  await expect(elemento(page, 'outIva')).toHaveText('3,02 €');
  await expect(elemento(page, 'outTotale')).toHaveText('33,26 €');

  expect(errori).toEqual([]);
});

test('Import JSON sintetico e gestione di un file non valido', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);

  // JSON con soli dati sintetici (senza marker [DATI_APP_JSON])
  const statoJson = {
    mese: 'Import sintetico', mesi: 2, canone: false,
    precF1: '1000', precF2: '2000', precF3: '3000',
    corrF1: '1005', corrF2: '2010', corrF3: '3015',
    kwh1: '50', kwh2: '30',
    pEnergia: '0.10', pDisp: '0.01', pReteKwh: '0.02',
    pAsos: '0.03', pArim: '0.001', pAccisa: '0.02',
    fEnergia: '5', fRete: '2', ivaPerc: '10',
    kwPotenza: '3', pPotenza: '1.5'
  };
  await page.locator('#fileInput').setInputFiles({
    name: 'scenario.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(statoJson), 'utf-8')
  });

  await expect(elemento(page, 'meseRiferimento')).toHaveValue('Import sintetico');
  await expect(elemento(page, 'badgePeriodo')).toHaveText('2 MESI');
  await expect(elemento(page, 'canoneTv')).not.toBeChecked();
  await expect(elemento(page, 'boxKwh2')).toBeVisible();
  await expect.poll(() => valoreDi(page, 'kwh1')).toBe('50');
  await expect.poll(() => valoreDi(page, 'kwh2')).toBe('30');
  await expect(elemento(page, 'saldoKwhBadge')).toHaveText('Consumi: 80 kWh');
  await expect(elemento(page, 'subCanone')).toHaveText('Non incluso');
  // canone escluso: l'importo mostrato deve essere zero (letto dal DOM)
  expect(importoInNumero(await elemento(page, 'outCanone').textContent())).toBe(0);
  await expect(elemento(page, 'subTotConsumi')).toHaveText('14,48 €');
  await expect(elemento(page, 'outImponibile')).toHaveText('37,48 €');
  await expect(elemento(page, 'outIva')).toHaveText('3,75 €');
  await expect(elemento(page, 'outSoloLuceTot')).toHaveText('41,23 €');
  await expect(elemento(page, 'outTotale')).toHaveText('41,23 €');

  const lettureCo2 = [await leggiCo2(page)]; // 80 kWh

  // File non riconosciuto: alert esplicito e stato invariato
  const messaggio = await importaFileEAttendiDialogo(page, {
    name: 'non_valido.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('contenuto non valido', 'utf-8')
  });
  expect(messaggio).toBe("File non riconosciuto: seleziona un file salvato con il pulsante 'Salva File'.");
  await expect(elemento(page, 'outTotale')).toHaveText('41,23 €');
  await expect.poll(() => valoreDi(page, 'kwh1')).toBe('50');
  await expect(elemento(page, 'meseRiferimento')).toHaveValue('Import sintetico');

  // Seconda lettura CO₂ a consumo diverso (60 kWh) per verificare la proporzionalità
  await elemento(page, 'kwh2').fill('10');
  lettureCo2.push(await leggiCo2(page)); // 60 kWh
  verificaCo2Proporzionale(lettureCo2);

  expect(errori).toEqual([]);
});

test('Stampa: il pulsante di stampa chiama window.print', async ({ page }) => {
  const errori = raccogliPageError(page);
  await page.goto(URL_PROGRAMMA);

  // Sostituzione di window.print con uno stub che conta le chiamate
  await page.evaluate(() => {
    window.__stampeEffettuate = 0;
    window.print = () => {
      window.__stampeEffettuate += 1;
    };
  });

  await page.locator(BTN_STAMPA).click();

  const stampe = await page.evaluate(() => window.__stampeEffettuate);
  expect(stampe).toBe(1);

  expect(errori).toEqual([]);
});
