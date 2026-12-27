import { test, expect } from '@playwright/test';
import { baselinePath, currentPath, hasOriginals } from '../config.mjs';

// Confronto tra la versione originale (originali/, servita da baselinePath)
// e la versione attuale pubblicata (servita da currentPath) di BYD viaggio.
// Le due pagine sono distinte e ricevono le STESSE modifiche: ogni output,
// il roadbook, il comportamento di reset e la copia del report devono essere
// identici. Eventuali anomalie preesistenti (inclusi pageerror) devono
// comparire in uguali misura prima e dopo: non vengono corrette ne' nascoste.

test.skip(!hasOriginals, 'Richiede i file locali in originali/');

const SLUG = 'byd-viaggio';

const INPUT_IDS = [
  'distanceInput', 'distanceSlider', 'batteryCapacity', 'baseConsumption',
  'startSocSlider', 'minStopSocInput', 'chargerPowerSelect', 'customTargetSlider',
  'tempSlider', 'homePrice', 'publicPrice', 'gasPrice', 'gasEfficiency'
];
const RADIO_NAMES = ['chargeStrategy', 'hvacMode', 'routeType', 'driveMode', 'loadMode'];
const OUTPUT_IDS = [
  'startSocDisplay', 'startKwhDisplay', 'customTargetDisplay', 'tempValueDisplay',
  'tempBadge', 'tempNote', 'hvacEcoKw', 'hvacComfortKw', 'driveDurationBadge',
  'totalTripDurationBadge', 'resConsumption', 'resRealRange', 'resStopCount',
  'resTotalChargeTime', 'costPer100KmBadge', 'rowHomeDetail', 'rowPublicDetail',
  'resEvCost', 'gasLitersInline', 'resGasCost', 'savingsPercentText', 'resSavingsAmount'
];

// Istantanea completa dello stato applicativo della pagina.
async function leggiStato(page) {
  return page.evaluate(({ inputIds, radioNames, outputIds }) => {
    const inputs = {};
    for (const id of inputIds) inputs[id] = document.getElementById(id).value;
    const radios = {};
    for (const name of radioNames) {
      const el = document.querySelector(`input[name="${name}"]:checked`);
      radios[name] = el ? el.value : null;
    }
    const outputs = {};
    for (const id of outputIds) {
      outputs[id] = document.getElementById(id).textContent.replace(/\s+/g, ' ').trim();
    }
    const normalizza = el => el.textContent.replace(/\s+/g, ' ').trim();
    return {
      titolo: document.title,
      inputs,
      radios,
      outputs,
      timeline: normalizza(document.getElementById('itineraryTimeline')),
      alertNascosto: document.getElementById('impossibleTripAlert').classList.contains('hidden'),
      customBoxNascosto: document.getElementById('customTargetBox').classList.contains('hidden'),
      modaleNascosta: document.getElementById('specsModal').classList.contains('hidden'),
      savingsClass: document.getElementById('savingsBox').className
    };
  }, { inputIds: INPUT_IDS, radioNames: RADIO_NAMES, outputIds: OUTPUT_IDS });
}

// Apre una pagina e attende che il motore di calcolo abbia renderizzato
// il roadbook (contenuto generato solo via JS): nessuna attesa arbitraria.
async function apriPagina(context, path) {
  const page = await context.newPage();
  const errori = [];
  page.on('pageerror', error => errori.push(error.message));
  await page.goto(path);
  await expect(page.locator('#itineraryTimeline')).toContainText('Partenza Viaggio');
  return { page, errori };
}

async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

function checkRadio(page, name, value) {
  return page.locator(`input[name="${name}"][value="${value}"]`).check({ force: true });
}

// Le STESSE modifiche applicate a entrambe le versioni.
async function applicoModifiche(page) {
  await page.locator('#distanceInput').fill('500');
  await page.locator('#batteryCapacity').fill('50');
  await page.locator('#baseConsumption').fill('16');
  await setRange(page, '#startSocSlider', 80);
  await page.locator('#minStopSocInput').fill('20');
  await page.locator('#chargerPowerSelect').selectOption('50');
  await checkRadio(page, 'chargeStrategy', 'custom');
  await setRange(page, '#customTargetSlider', 90);
  await setRange(page, '#tempSlider', -5);
  await checkRadio(page, 'hvacMode', 'comfort');
  await checkRadio(page, 'routeType', 'city');
  await checkRadio(page, 'driveMode', 'sport');
  await checkRadio(page, 'loadMode', 'full');
  await page.locator('#homePrice').fill('0.30');
  await page.locator('#publicPrice').fill('0.80');
  await page.locator('#gasPrice').fill('1.90');
  await page.locator('#gasEfficiency').fill('14');
}

// Stub di execCommand per catturare il report "copiato" negli appunti.
async function installaStubCopia(page) {
  await page.evaluate(() => {
    window.__testoCopiato = null;
    document.execCommand = cmd => {
      if (cmd === 'copy') {
        const area = document.querySelector('textarea');
        window.__testoCopiato = area ? area.value : null;
      }
      return true;
    };
  });
}

async function leggiCopia(page) {
  return page.evaluate(() => ({
    testo: window.__testoCopiato,
    toast: document.getElementById('toastMessage').textContent
  }));
}

test.describe('BYD viaggio — originale vs attuale', () => {
  test('output iniziali identici', async ({ browser }) => {
    const contestoOriginale = await browser.newContext();
    const contestoAttuale = await browser.newContext();
    const originale = await apriPagina(contestoOriginale, baselinePath(SLUG));
    const attuale = await apriPagina(contestoAttuale, currentPath(SLUG));

    const statoOriginale = await leggiStato(originale.page);
    const statoAttuale = await leggiStato(attuale.page);

    expect(statoAttuale, 'stato iniziale della versione attuale diversa dall\'originale').toEqual(statoOriginale);
    // Le anomalie JavaScript preesistenti devono essere identiche prima/dopo
    expect(attuale.errori, 'pageerror diversi rispetto all\'originale').toEqual(originale.errori);

    await contestoOriginale.close();
    await contestoAttuale.close();
  });

  test('stesse modifiche producono gli stessi output', async ({ browser }) => {
    const contestoOriginale = await browser.newContext();
    const contestoAttuale = await browser.newContext();
    const originale = await apriPagina(contestoOriginale, baselinePath(SLUG));
    const attuale = await apriPagina(contestoAttuale, currentPath(SLUG));

    const inizialeOriginale = await leggiStato(originale.page);
    const inizialeAttuale = await leggiStato(attuale.page);

    await applicoModifiche(originale.page);
    await applicoModifiche(attuale.page);

    const modificatoOriginale = await leggiStato(originale.page);
    const modificatoAttuale = await leggiStato(attuale.page);

    // Le modifiche devono aver prodotto un stato diverso da quello iniziale
    // (altrimenti il confronto sarebbe vuoto)
    expect(modificatoOriginale.outputs).not.toEqual(inizialeOriginale.outputs);
    expect(modificatoAttuale, 'output dopo le modifiche diversi dall\'originale').toEqual(modificatoOriginale);

    // Reset su entrambe: deve ripristinare lo stato iniziale in uguale misura
    await originale.page.locator('button[onclick="resetDefaults()"]').click();
    await attuale.page.locator('button[onclick="resetDefaults()"]').click();

    await expect(originale.page.locator('#toastMessage')).toHaveText('Parametri ripristinati.');
    await expect(attuale.page.locator('#toastMessage')).toHaveText('Parametri ripristinati.');

    const resetOriginale = await leggiStato(originale.page);
    const resetAttuale = await leggiStato(attuale.page);

    expect(resetOriginale, 'reset dell\'originale non ripristina lo stato iniziale').toEqual(inizialeOriginale);
    expect(resetAttuale, 'reset dell\'attuale diverso dal reset dell\'originale').toEqual(resetOriginale);
    expect(resetAttuale, 'reset dell\'attuale non ripristina il proprio stato iniziale').toEqual(inizialeAttuale);
    expect(attuale.errori).toEqual(originale.errori);

    await contestoOriginale.close();
    await contestoAttuale.close();
  });

  test('copia del report negli appunti identica', async ({ browser }) => {
    const contestoOriginale = await browser.newContext();
    const contestoAttuale = await browser.newContext();
    const originale = await apriPagina(contestoOriginale, baselinePath(SLUG));
    const attuale = await apriPagina(contestoAttuale, currentPath(SLUG));

    // Modifiche identiche prima della copia, così il report è non banale
    await applicoModifiche(originale.page);
    await applicoModifiche(attuale.page);

    await installaStubCopia(originale.page);
    await installaStubCopia(attuale.page);

    await originale.page.locator('button[onclick="copySummary()"]').click();
    await attuale.page.locator('button[onclick="copySummary()"]').click();

    const copiaOriginale = await leggiCopia(originale.page);
    const copiaAttuale = await leggiCopia(attuale.page);

    expect(copiaOriginale.testo, 'report originale vuoto').toBeTruthy();
    expect(copiaOriginale.testo).toContain('PIANO VIAGGIO BYD DOLPHIN SURF');
    expect(copiaAttuale, 'report copiato diverso dall\'originale').toEqual(copiaOriginale);
    expect(attuale.errori).toEqual(originale.errori);

    await contestoOriginale.close();
    await contestoAttuale.close();
  });
});
