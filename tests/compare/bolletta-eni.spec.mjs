import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { baselinePath, currentPath, hasOriginals } from '../config.mjs';

// Confronto ANONIMIZZATO tra la versione originale (baseline, HTML estratto
// dal wrapper in originali/) e la versione pubblicata locale, usando due page
// distinte. Tutte le modifiche applicate sono SINTETICHE e inventate: nel
// codice e nei commenti non compaiono letture reali, periodi reali, nomi
// personali, codici contratto/POD ne' tariffe contrattuali preimpostate.
// Le anomalie preesistenti non vengono corrette ne' nascoste: i due stati
// devono risultare identici prima e dopo le stesse modifiche. Dove serve un
// riferimento allo stato iniziale, questo viene letto dal DOM a runtime.

const messaggioSkip = 'Richiede i file locali in originali/';
const URL_BASELINE = baselinePath('bolletta-eni');
const URL_ATTUALE = currentPath('bolletta-eni');

// Scenario esplicitamente sintetico (valori inventati).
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

// ---------- Helper ----------

// Fotografia completa dello stato applicativo letta dal DOM a runtime.
async function snapshotStato(pagina) {
  return pagina.evaluate(({ idInput, idOutput }) => {
    const stato = { titolo: document.title };
    for (const id of idInput) {
      const el = document.getElementById(id);
      stato[`input:${id}`] = el ? el.value : null;
    }
    for (const id of idOutput) {
      const el = document.getElementById(id);
      stato[`output:${id}`] = el ? el.textContent : null;
    }
    stato['box2MesiNascosto'] = document.getElementById('box2Mesi').classList.contains('hidden');
    stato['box1MeseNascosto'] = document.getElementById('box1Mese').classList.contains('hidden');
    stato['classeBtn2Mesi'] = document.getElementById('btnPeriodo2Mesi').className;
    stato['classeBtn1Mese'] = document.getElementById('btnPeriodo1Mese').className;
    return stato;
  }, { idInput: ID_INPUT, idOutput: ID_OUTPUT });
}

async function apriPagina(context, url, errori) {
  const pagina = await context.newPage();
  pagina.on('pageerror', (errore) => errori.push(`${url}: ${errore.message}`));
  await pagina.goto(url);
  return pagina;
}

async function apriCoppia(context) {
  const errori = [];
  const baseline = await apriPagina(context, URL_BASELINE, errori);
  const attuale = await apriPagina(context, URL_ATTUALE, errori);
  return { baseline, attuale, errori };
}

async function expectStessiOutput(baseline, attuale) {
  const [snapshotBaseline, snapshotAttuale] = await Promise.all([
    snapshotStato(baseline),
    snapshotStato(attuale)
  ]);
  expect(snapshotAttuale).toEqual(snapshotBaseline);
  return snapshotAttuale;
}

// Applica lo stesso scenario sintetico a una pagina. Ordine obbligatorio:
// prima le letture (ricalcolano i consumi), poi i consumi, poi le tariffe.
async function compilaScenarioSintetico(pagina, { periodo = null } = {}) {
  const letture = { ...SCENARIO.letturePrecedenti, ...SCENARIO.lettureAttuali };
  for (const [id, valore] of Object.entries(letture)) {
    await pagina.fill(`#${id}`, valore);
  }
  await pagina.fill('#kwhMese1', SCENARIO.consumi.kwhMese1);
  await pagina.fill('#kwhMese2', SCENARIO.consumi.kwhMese2);
  for (const [id, valore] of Object.entries(SCENARIO.tarifas)) {
    await pagina.fill(`#${id}`, valore);
  }
  if (periodo !== null) {
    await pagina.fill('#meseCorrente', periodo);
  }
}

async function suEntambe(baseline, attuale, azione) {
  await azione(baseline);
  await azione(attuale);
}

async function scaricaJson(pagina) {
  const [download] = await Promise.all([
    pagina.waitForEvent('download'),
    pagina.click('#btnSaveFile')
  ]);
  const percorsoFile = await download.path();
  const contenuto = await readFile(percorsoFile, 'utf8');
  return { nomeFile: download.suggestedFilename(), payload: JSON.parse(contenuto) };
}

function fileJson(nome, dati) {
  return { name: nome, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(dati), 'utf8') };
}

test.describe('Bolletta — confronto baseline/originale vs pubblicata (test anonimizati)', () => {

  test('titolo e valori iniziali identici', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    const snapshot = await expectStessiOutput(baseline, attuale);
    // Controlli di senso dinamici: nessun valore preimpostato scritto nel test
    expect(snapshot.titolo).toBeTruthy();
    expect(snapshot['output:totaleBollettaDisplay']).toMatch(/€/);
    expect(snapshot['output:totaleKwhBadge']).toMatch(/^Totale: .+ kWh$/);
    expect(errori).toEqual([]);
  });

  test('stesso scenario sintetico e stesse modifiche alle letture: output identici', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    await suEntambe(baseline, attuale, (pagina) => compilaScenarioSintetico(pagina));
    let snapshot = await expectStessiOutput(baseline, attuale);
    // Ancoraggi sintetici (valori inventati)
    expect(snapshot['output:diffFasceBadge']).toBe('Δ F1: 10 · F2: 20 · F3: 30');
    expect(snapshot['output:totaleKwhBadge']).toBe('Totale: 60 kWh');
    expect(snapshot['output:totaleBollettaDisplay']).toBe('42,78 €');

    await suEntambe(baseline, attuale, (pagina) => pagina.fill('#currF1', '1110'));
    snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:diffFasceBadge']).toBe('Δ F1: 110 · F2: 20 · F3: 30');
    expect(snapshot['output:totaleKwhBadge']).toBe('Totale: 160 kWh');

    await suEntambe(baseline, attuale, (pagina) => pagina.fill('#currF3', '2500'));
    snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:diffFasceBadge']).toBe('Δ F1: 110 · F2: 20 · F3: 0');
    expect(errori).toEqual([]);
  });

  test('modalità 1 mese e profili dispacciamento: output identici', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    await suEntambe(baseline, attuale, (pagina) => compilaScenarioSintetico(pagina));
    await suEntambe(baseline, attuale, (pagina) => pagina.click('#btnPeriodo1Mese'));
    let snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:totaleBollettaDisplay']).toBe('27,10 €');
    expect(snapshot['box1MeseNascosto']).toBe(false);
    expect(snapshot['box2MesiNascosto']).toBe(true);

    // Profili selezionati per indice (ordine delle opzioni del sorgente)
    await suEntambe(baseline, attuale, (pagina) => pagina.selectOption('#profiloDisp', { index: 1 }));
    snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:totaleBollettaDisplay']).toBe('26,44 €');

    await suEntambe(baseline, attuale, (pagina) => pagina.selectOption('#profiloDisp', { index: 2 }));
    snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:totaleBollettaDisplay']).toBe('26,77 €');

    await suEntambe(baseline, attuale, (pagina) => pagina.click('#btnPeriodo2Mesi'));
    snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:totaleBollettaDisplay']).toBe('42,78 €');
    expect(errori).toEqual([]);
  });

  test('stesse modifiche a parametri sintetici: output identici', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    await suEntambe(baseline, attuale, (pagina) => compilaScenarioSintetico(pagina));

    await suEntambe(baseline, attuale, (pagina) => pagina.fill('#aliquotaIva', '22'));
    let snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:totaleBollettaDisplay']).toBe('47,45 €');
    expect(snapshot['output:rowIva']).toBe('8,56 €');

    await suEntambe(baseline, attuale, async (pagina) => {
      await pagina.fill('#aliquotaIva', '10');
      await pagina.fill('#kwhMese1', '40');
    });
    snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['output:totaleKwhBadge']).toBe('Totale: 75 kWh');
    expect(snapshot['output:totaleBollettaDisplay']).toBe('45,40 €');
    expect(errori).toEqual([]);
  });

  test('azzera kWh e ripristino: comportamenti identici', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    // Stato iniziale letto dal DOM a runtime su entrambe le pagine
    const inizialeBaseline = await snapshotStato(baseline);
    const inizialeAttuale = await snapshotStato(attuale);

    await suEntambe(baseline, attuale, (pagina) => compilaScenarioSintetico(pagina));

    await suEntambe(baseline, attuale, (pagina) => pagina.click('#btnZeroKwh'));
    const snapshotZero = await expectStessiOutput(baseline, attuale);
    expect(snapshotZero['output:totaleKwhBadge']).toBe('Totale: 0 kWh');
    expect(snapshotZero['output:totaleBollettaDisplay']).toBe('31,90 €');

    // Ulteriori modifiche sintetiche, poi ripristino su entrambe
    await suEntambe(baseline, attuale, async (pagina) => {
      await pagina.fill('#currF1', '1110');
      await pagina.click('#btnPeriodo1Mese');
      await pagina.selectOption('#profiloDisp', { index: 2 });
      await pagina.click('#btnResetPdf');
    });

    const snapshotReset = await expectStessiOutput(baseline, attuale);
    // Dopo il ripristino entrambe tornano al proprio stato iniziale (dinamico)
    expect(snapshotReset).toEqual(inizialeBaseline);
    expect(snapshotReset).toEqual(inizialeAttuale);
    expect(errori).toEqual([]);
  });

  test('export JSON: nome file e contenuto identici (escluso timestamp savedAt)', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    await suEntambe(baseline, attuale, (pagina) => compilaScenarioSintetico(pagina, { periodo: 'Periodo Test' }));

    const exportBaseline = await scaricaJson(baseline);
    const exportAttuale = await scaricaJson(attuale);

    expect(exportAttuale.nomeFile).toBe(exportBaseline.nomeFile);
    // Nome derivato dal periodo sintetico impostato dal test
    expect(exportAttuale.nomeFile).toBe('bolletta_plenitude_periodo_test.json');

    // savedAt è l'unico campo variabile: lo rimuovo prima del confronto
    delete exportBaseline.payload.savedAt;
    delete exportAttuale.payload.savedAt;
    expect(exportAttuale.payload).toEqual(exportBaseline.payload);

    // Ancoraggi sintetici sul contenuto esportato
    expect(exportAttuale.payload.meseCorrente).toBe('Periodo Test');
    expect(exportAttuale.payload.consumi.kwhMese1).toBe('25');
    expect(exportAttuale.payload.tariffe.tariffaEnergia).toBe('0.1');
    expect(errori).toEqual([]);
  });

  test('import JSON: stesso file sintetico produce lo stesso stato su entrambe', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    await suEntambe(baseline, attuale, (pagina) =>
      pagina.setInputFiles('#fileLoaderInput', fileJson('scenario_sintetico.json', payloadImportSintetico))
    );

    // Attesa sul valore applicativo: l'import è asincrono (FileReader)
    await expect(baseline.locator('#meseCorrente')).toHaveValue('Periodo Test Import');
    await expect(attuale.locator('#meseCorrente')).toHaveValue('Periodo Test Import');

    const snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot['input:kwhSingolo']).toBe('60');
    expect(snapshot['output:totaleKwhBadge']).toBe('Totale: 60 kWh');
    expect(snapshot['output:totaleBollettaDisplay']).toBe('28,97 €');
    expect(snapshot['box1MeseNascosto']).toBe(false);
    expect(errori).toEqual([]);
  });

  test('import JSON non valido: stesso messaggio di alert e stato invariato', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    const inizialeBaseline = await snapshotStato(baseline);
    const inizialeAttuale = await snapshotStato(attuale);

    const fileNonValido = () => ({
      name: 'file_non_valido.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ questo non è JSON', 'utf8')
    });

    const [dialogBaseline] = await Promise.all([
      baseline.waitForEvent('dialog'),
      baseline.setInputFiles('#fileLoaderInput', fileNonValido())
    ]);
    const messaggioBaseline = dialogBaseline.message();
    await dialogBaseline.accept();

    const [dialogAttuale] = await Promise.all([
      attuale.waitForEvent('dialog'),
      attuale.setInputFiles('#fileLoaderInput', fileNonValido())
    ]);
    expect(dialogAttuale.message()).toBe(messaggioBaseline);
    expect(dialogAttuale.message()).toBe('Il file selezionato non è valido.');
    await dialogAttuale.accept();

    // Dopo l'alert lo stato deve essere ancora quello iniziale su entrambe
    const snapshot = await expectStessiOutput(baseline, attuale);
    expect(snapshot).toEqual(inizialeBaseline);
    expect(snapshot).toEqual(inizialeAttuale);
    expect(errori).toEqual([]);
  });

  test('stampa: window.print chiamata su entrambe le versioni', async ({ context }) => {
    test.skip(!hasOriginals, messaggioSkip);
    const { baseline, attuale, errori } = await apriCoppia(context);

    await suEntambe(baseline, attuale, async (pagina) => {
      await pagina.evaluate(() => {
        window.__printChiamate = 0;
        window.print = () => {
          window.__printChiamate += 1;
        };
      });
      await pagina.click('#btnPrint');
    });

    const chiamateBaseline = await baseline.evaluate(() => window.__printChiamate);
    const chiamateAttuale = await attuale.evaluate(() => window.__printChiamate);
    expect(chiamateAttuale).toBe(chiamateBaseline);
    expect(chiamateAttuale).toBe(1);
    expect(errori).toEqual([]);
  });

});
