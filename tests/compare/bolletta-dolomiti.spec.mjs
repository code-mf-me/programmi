import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { baselinePath, currentPath, hasOriginals } from '../config.mjs';

// Confronto tra la versione originale in originali/ (baseline) e la versione
// pubblicata locale di 'bolletta-dolomiti', usando due page distinte.
// Tutte le modifiche applicate sono ESPLICITAMENTE SINTETICHE: nessun
// identificativo reale, lettura reale, nome personale, periodo contrattuale
// o valore tariffario preimpostato compare in codice o commenti.
// Le anomalie preesistenti non vengono corrette ne nascoste: i due stati
// devono risultare identici prima e dopo le stesse modifiche.
// Gli identificativi di contratto vengono solo letti dalle pagine a runtime
// e confrontati dinamicamente, mai scritti nel test.

const URL_BASELINE = baselinePath('bolletta-dolomiti');
const URL_ATTUALE = currentPath('bolletta-dolomiti');
const MOTIVO_SKIP = 'Richiede i file locali in originali/';

// Pulsanti azione selezionati tramite l'attributo onclick del sorgente:
// i loro testi visibili potrebbero contenere riferimenti a periodi reali.
const BTN_AZZERA = 'button[onclick="azzeraKwh()"]';
const BTN_RIPRISTINA = 'button[onclick="ripristina()"]';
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

async function snapshotPagina(page) {
  return page.evaluate(
    ({ idInput, idOutput, idClassi, idDisplay }) => {
      const stato = { titolo: document.title, input: {}, output: {}, classi: {}, display: {}, canoneTv: null };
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

async function expectStessoStato(pageBaseline, pageAttuale) {
  const [baseline, attuale] = await Promise.all([
    snapshotPagina(pageBaseline),
    snapshotPagina(pageAttuale)
  ]);
  expect(attuale).toEqual(baseline);
}

async function apriEntrambeLeVersioni(page) {
  const pageBaseline = await page.context().newPage();
  const erroriBaseline = raccogliPageError(pageBaseline);
  const erroriAttuale = raccogliPageError(page);
  await Promise.all([
    pageBaseline.goto(URL_BASELINE),
    page.goto(URL_ATTUALE)
  ]);
  // Controllo di caricamento senza riferimenti a dati reali
  await expect(pageBaseline).toHaveTitle(/Calcolo Bollette Luce/i);
  await expect(page).toHaveTitle(/Calcolo Bollette Luce/i);
  return { pageBaseline, erroriBaseline, erroriAttuale };
}

async function passoConConfronto(pageBaseline, pageAttuale, azione) {
  await azione(pageBaseline);
  await azione(pageAttuale);
  await expectStessoStato(pageBaseline, pageAttuale);
}

// Applica lo scenario sintetico su una page: modalità 1 mese, canone attivo,
// letture e parametri inventati, mese di esempio.
async function applicaScenarioSintetico(p) {
  await p.locator('#btn1Mese').click();
  await p.locator('#canoneTv').setChecked(true);
  for (const id of ['precF1', 'precF2', 'precF3', 'corrF1', 'corrF2', 'corrF3']) {
    await p.locator('#' + id).fill(SCENARIO[id]);
  }
  for (const id of ['pEnergia', 'pDisp', 'pReteKwh', 'pAsos', 'pArim', 'pAccisa', 'fEnergia', 'fRete', 'ivaPerc', 'kwPotenza', 'pPotenza']) {
    await p.locator('#' + id).fill(SCENARIO[id]);
  }
  await p.locator('#meseRiferimento').fill(SCENARIO.mese);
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

// Nel TXT sono variabili/oscurabili solo: la riga con la data di salvataggio
// (rimossa) e la riga con l'identificativo di contratto (oscurata).
// Tutto il resto deve essere identico tra le due versioni.
function normalizzaExport(testo) {
  return testo
    .split('\n')
    .filter(riga => !riga.startsWith('Salvato il:'))
    .map(riga => (riga.startsWith('POD:') ? 'POD: <oscurato>' : riga))
    .join('\n');
}

// Legge l'identificativo del contratto dalla pagina: solo confronto dinamico.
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

// ---------- Test ----------

test('Stato iniziale: confronto dinamico tra originale e attuale', async ({ page }) => {
  test.skip(!hasOriginals, MOTIVO_SKIP);
  const { pageBaseline, erroriBaseline, erroriAttuale } = await apriEntrambeLeVersioni(page);

  await expectStessoStato(pageBaseline, page);

  expect(erroriAttuale).toEqual(erroriBaseline);
});

test('Stesse modifiche sintetiche su entrambe le versioni: stesse uscite', async ({ page }) => {
  test.skip(!hasOriginals, MOTIVO_SKIP);
  const { pageBaseline, erroriBaseline, erroriAttuale } = await apriEntrambeLeVersioni(page);

  await passoConConfronto(pageBaseline, page, applicaScenarioSintetico);
  await passoConConfronto(pageBaseline, page, p => p.locator('#btn2Mesi').click());
  await passoConConfronto(pageBaseline, page, p => p.locator('#kwh2').fill('10'));
  await passoConConfronto(pageBaseline, page, p => p.locator('#canoneTv').uncheck());
  await passoConConfronto(pageBaseline, page, p => p.locator('#corrF1').fill('1015'));
  await passoConConfronto(pageBaseline, page, p => p.locator('#pEnergia').fill('0.20'));
  await passoConConfronto(pageBaseline, page, p => p.locator('#ivaPerc').fill('22'));
  await passoConConfronto(pageBaseline, page, p => p.locator('#fEnergia').fill('8'));
  await passoConConfronto(pageBaseline, page, p => p.locator('#meseRiferimento').fill('Confronto sintetico'));

  // Stampa: stesso numero di chiamate a window.print su entrambe le versioni
  for (const p of [pageBaseline, page]) {
    await p.evaluate(() => {
      window.__stampeEffettuate = 0;
      window.print = () => {
        window.__stampeEffettuate += 1;
      };
    });
  }
  await pageBaseline.locator(BTN_STAMPA).click();
  await page.locator(BTN_STAMPA).click();
  const stampeBaseline = await pageBaseline.evaluate(() => window.__stampeEffettuate);
  const stampeAttuale = await page.evaluate(() => window.__stampeEffettuate);
  expect(stampeAttuale).toBe(stampeBaseline);

  expect(erroriAttuale).toEqual(erroriBaseline);
});

test('Azzeramento e ripristino: stessi comportamenti', async ({ page }) => {
  test.skip(!hasOriginals, MOTIVO_SKIP);
  const { pageBaseline, erroriBaseline, erroriAttuale } = await apriEntrambeLeVersioni(page);

  // Modifiche con soli dati sintetici prima di azzerare
  await passoConConfronto(pageBaseline, page, applicaScenarioSintetico);
  await passoConConfronto(pageBaseline, page, p => p.locator('#kwh1').fill('999'));
  await passoConConfronto(pageBaseline, page, p => p.locator('#canoneTv').uncheck());
  await passoConConfronto(pageBaseline, page, p => p.locator('#btn2Mesi').click());
  await passoConConfronto(pageBaseline, page, p => p.locator('#meseRiferimento').fill('Scenario di prova'));

  await passoConConfronto(pageBaseline, page, p => p.locator(BTN_AZZERA).click());
  await passoConConfronto(pageBaseline, page, p => p.locator(BTN_RIPRISTINA).click());

  expect(erroriAttuale).toEqual(erroriBaseline);
});

test('Export TXT: confronto con timestamp e identificativo oscurati', async ({ page }) => {
  test.skip(!hasOriginals, MOTIVO_SKIP);
  const { pageBaseline, erroriBaseline, erroriAttuale } = await apriEntrambeLeVersioni(page);

  // Stesso scenario sintetico su entrambe le versioni prima del salvataggio
  await passoConConfronto(pageBaseline, page, applicaScenarioSintetico);
  await passoConConfronto(pageBaseline, page, p => p.locator('#btn2Mesi').click());
  await passoConConfronto(pageBaseline, page, p => p.locator('#kwh2').fill('10'));

  const salvataggioBaseline = await salvaFileTxt(pageBaseline);
  const salvataggioAttuale = await salvaFileTxt(page);

  expect(salvataggioAttuale.download.suggestedFilename()).toBe(salvataggioBaseline.download.suggestedFilename());

  // La riga del timestamp deve essere presente in entrambi i file
  expect(salvataggioBaseline.contenuto).toMatch(/^Salvato il: .+$/m);
  expect(salvataggioAttuale.contenuto).toMatch(/^Salvato il: .+$/m);

  // Identificativo di contratto: solo lettura dinamica dalle pagine,
  // mai scritto nel test; deve essere coerente tra pagina ed export
  const podBaseline = await codicePodDallaPagina(pageBaseline);
  const podAttuale = await codicePodDallaPagina(page);
  expect(podAttuale).toBeTruthy();
  expect(podAttuale).toBe(podBaseline);
  expect(salvataggioBaseline.contenuto).toContain(podBaseline);
  expect(salvataggioAttuale.contenuto).toContain(podAttuale);

  // Contenuto confrontato oscurando timestamp e riga dell'identificativo
  expect(normalizzaExport(salvataggioAttuale.contenuto)).toBe(normalizzaExport(salvataggioBaseline.contenuto));

  expect(erroriAttuale).toEqual(erroriBaseline);
});

test('Import JSON sintetico: stesso stato applicato su entrambe le versioni', async ({ page }) => {
  test.skip(!hasOriginals, MOTIVO_SKIP);
  const { pageBaseline, erroriBaseline, erroriAttuale } = await apriEntrambeLeVersioni(page);

  const stato = {
    mese: 'Import sintetico', mesi: 2, canone: false,
    precF1: '1000', precF2: '2000', precF3: '3000',
    corrF1: '1005', corrF2: '2010', corrF3: '3015',
    kwh1: '50', kwh2: '30',
    pEnergia: '0.10', pDisp: '0.01', pReteKwh: '0.02',
    pAsos: '0.03', pArim: '0.001', pAccisa: '0.02',
    fEnergia: '5', fRete: '2', ivaPerc: '10',
    kwPotenza: '3', pPotenza: '1.5'
  };
  const preparaFile = () => ({
    name: 'scenario.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(stato), 'utf-8')
  });

  await pageBaseline.locator('#fileInput').setInputFiles(preparaFile());
  await page.locator('#fileInput').setInputFiles(preparaFile());

  // Attesa dell'import asincrono (FileReader) su entrambe le page
  await expect(pageBaseline.locator('#meseRiferimento')).toHaveValue('Import sintetico');
  await expect(page.locator('#meseRiferimento')).toHaveValue('Import sintetico');
  await expectStessoStato(pageBaseline, page);

  expect(erroriAttuale).toEqual(erroriBaseline);
});

test('Import TXT con marker e file non valido: stessi comportamenti', async ({ page }) => {
  test.skip(!hasOriginals, MOTIVO_SKIP);
  const { pageBaseline, erroriBaseline, erroriAttuale } = await apriEntrambeLeVersioni(page);

  // TXT sintetico con marker [DATI_APP_JSON] in coda, come quello da export
  const testoTxt = [
    'RIEPILOGO SINTETICO DI PROVA',
    'riga libera qualsiasi',
    '[DATI_APP_JSON]{"mese":"Txt sintetico","mesi":2,"canone":true,"kwh1":"123","kwh2":"45","pEnergia":"0.15"}'
  ].join('\n');
  const preparaFileTxt = () => ({
    name: 'prova_sintetica.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(testoTxt, 'utf-8')
  });

  await pageBaseline.locator('#fileInput').setInputFiles(preparaFileTxt());
  await page.locator('#fileInput').setInputFiles(preparaFileTxt());

  await expect(pageBaseline.locator('#meseRiferimento')).toHaveValue('Txt sintetico');
  await expect(page.locator('#meseRiferimento')).toHaveValue('Txt sintetico');
  await expectStessoStato(pageBaseline, page);

  // File non valido: stesso messaggio di alert su entrambe le versioni
  const preparaFileNonValido = () => ({
    name: 'non_valido.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('contenuto non valido', 'utf-8')
  });

  const messaggioBaseline = await importaFileEAttendiDialogo(pageBaseline, preparaFileNonValido());
  const messaggioAttuale = await importaFileEAttendiDialogo(page, preparaFileNonValido());

  expect(messaggioAttuale).toBeTruthy();
  expect(messaggioAttuale).toBe(messaggioBaseline);

  // Dopo l'alert lo stato deve essere rimasto identico su entrambe
  await expectStessoStato(pageBaseline, page);

  expect(erroriAttuale).toEqual(erroriBaseline);
});
