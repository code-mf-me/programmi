import { test, expect } from '@playwright/test';
import { currentPath } from '../config.mjs';

// Test della versione pubblicata locale di BYD viaggio (slug: byd-viaggio).
// Il programma non ha export/import, download o stampa: sono presenti
// reset, copia del report negli appunti, modale specifiche e avviso di
// viaggio impossibile. La pagina richiede le CDN esistenti (Tailwind,
// FontAwesome, Google Fonts): eventuali pageerror fanno fallire il test.

const SLUG = 'byd-viaggio';

// Selettori robusti derivati dagli ID del sorgente HTML.
const SEL = {
  distanceInput: '#distanceInput',
  distanceSlider: '#distanceSlider',
  batteryCapacity: '#batteryCapacity',
  baseConsumption: '#baseConsumption',
  startSocSlider: '#startSocSlider',
  startSocDisplay: '#startSocDisplay',
  startKwhDisplay: '#startKwhDisplay',
  minStopSocInput: '#minStopSocInput',
  chargerPowerSelect: '#chargerPowerSelect',
  customTargetBox: '#customTargetBox',
  customTargetSlider: '#customTargetSlider',
  customTargetDisplay: '#customTargetDisplay',
  tempSlider: '#tempSlider',
  tempValueDisplay: '#tempValueDisplay',
  tempBadge: '#tempBadge',
  hvacEcoKw: '#hvacEcoKw',
  hvacComfortKw: '#hvacComfortKw',
  homePrice: '#homePrice',
  publicPrice: '#publicPrice',
  gasPrice: '#gasPrice',
  gasEfficiency: '#gasEfficiency',
  driveDurationBadge: '#driveDurationBadge',
  totalTripDurationBadge: '#totalTripDurationBadge',
  resConsumption: '#resConsumption',
  resRealRange: '#resRealRange',
  resStopCount: '#resStopCount',
  resTotalChargeTime: '#resTotalChargeTime',
  impossibleTripAlert: '#impossibleTripAlert',
  itineraryTimeline: '#itineraryTimeline',
  costPer100KmBadge: '#costPer100KmBadge',
  rowHomeDetail: '#rowHomeDetail',
  rowPublicDetail: '#rowPublicDetail',
  resEvCost: '#resEvCost',
  gasLitersInline: '#gasLitersInline',
  resGasCost: '#resGasCost',
  savingsBox: '#savingsBox',
  savingsPercentText: '#savingsPercentText',
  resSavingsAmount: '#resSavingsAmount',
  toast: '#toast',
  toastMessage: '#toastMessage',
  specsModal: '#specsModal',
  btnReset: 'button[onclick="resetDefaults()"]',
  btnCopia: 'button[onclick="copySummary()"]',
  btnScheda: 'header button[onclick="toggleSpecsModal()"]'
};

// Apre la app pubblicata e attende che il motore di calcolo abbia
// sostituito i segnaposto statici dell'HTML (nessuna attesa arbitraria).
// Restituisce l'array dei pageerror raccolti.
async function apriApp(page) {
  const errori = [];
  page.on('pageerror', error => errori.push(error.message));
  await page.goto(currentPath(SLUG));
  await expect(page.locator(SEL.resConsumption)).toHaveText('20.3');
  await expect(page.locator(SEL.itineraryTimeline)).toContainText('Partenza Viaggio');
  return errori;
}

// Imposta uno slider range scatenando l'evento 'input' ascoltato dalla app.
async function setRange(page, selector, value) {
  await page.locator(selector).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

// Seleziona un radio (input sr-only: si forza il check, la app ascelta 'change').
function checkRadio(page, name, value) {
  return page.locator(`input[name="${name}"][value="${value}"]`).check({ force: true });
}

test.describe('BYD viaggio — versione pubblicata', () => {
  test('titolo, controlli e valori iniziali', async ({ page }) => {
    const errori = await apriApp(page);

    await expect(page).toHaveTitle('BYD Dolphin Surf Comfort (43.2 kWh) - Pianificatore Viaggio & Soste EV');

    // Valori iniziali dei controlli
    await expect(page.locator(SEL.distanceInput)).toHaveValue('420');
    await expect(page.locator(SEL.distanceSlider)).toHaveValue('420');
    await expect(page.locator(SEL.batteryCapacity)).toHaveValue('43.2');
    await expect(page.locator(SEL.baseConsumption)).toHaveValue('14.8');
    await expect(page.locator(SEL.startSocSlider)).toHaveValue('100');
    await expect(page.locator(SEL.minStopSocInput)).toHaveValue('15');
    await expect(page.locator(SEL.chargerPowerSelect)).toHaveValue('65');
    await expect(page.locator(SEL.customTargetSlider)).toHaveValue('85');
    await expect(page.locator(SEL.tempSlider)).toHaveValue('18');
    await expect(page.locator(SEL.homePrice)).toHaveValue('0.25');
    await expect(page.locator(SEL.publicPrice)).toHaveValue('0.65');
    await expect(page.locator(SEL.gasPrice)).toHaveValue('1.78');
    await expect(page.locator(SEL.gasEfficiency)).toHaveValue('16.5');

    // Radio selezionati di default
    await expect(page.locator('input[name="chargeStrategy"][value="optimal"]')).toBeChecked();
    await expect(page.locator('input[name="hvacMode"][value="eco"]')).toBeChecked();
    await expect(page.locator('input[name="routeType"][value="highway"]')).toBeChecked();
    await expect(page.locator('input[name="driveMode"][value="normal"]')).toBeChecked();
    await expect(page.locator('input[name="loadMode"][value="1"]')).toBeChecked();

    // Pannelli inizialmente nascosti (classi del sorgente, non dipendono dalle CDN)
    await expect(page.locator(SEL.customTargetBox)).toHaveClass(/hidden/);
    await expect(page.locator(SEL.impossibleTripAlert)).toHaveClass(/hidden/);
    await expect(page.locator(SEL.specsModal)).toHaveClass(/hidden/);

    // Display calcolati all'avvio
    await expect(page.locator(SEL.startSocDisplay)).toHaveText('100%');
    await expect(page.locator(SEL.startKwhDisplay)).toHaveText('43.2 kWh');
    await expect(page.locator(SEL.customTargetDisplay)).toHaveText('85%');
    await expect(page.locator(SEL.tempValueDisplay)).toHaveText('18 °C');
    await expect(page.locator(SEL.tempBadge)).toHaveText('Ottimale');
    await expect(page.locator(SEL.hvacEcoKw)).toHaveText('~0.1 kW');
    await expect(page.locator(SEL.hvacComfortKw)).toHaveText('~0.3 kW');

    expect(errori, 'nessun pageerror all\'apertura').toEqual([]);
  });

  test('calcolo predefinito: riepilogo, soste, tempi e costi', async ({ page }) => {
    const errori = await apriApp(page);

    await expect(page.locator(SEL.resConsumption)).toHaveText('20.3');
    await expect(page.locator(SEL.resRealRange)).toHaveText('213');
    await expect(page.locator(SEL.resStopCount)).toHaveText('2');
    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('1h 00m');
    await expect(page.locator(SEL.driveDurationBadge)).toHaveText('Guida: 3h 45m');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 4h 45m');

    // Riepilogo economico
    await expect(page.locator(SEL.rowHomeDetail)).toHaveText('36.3 kWh • 9,07 €');
    await expect(page.locator(SEL.rowPublicDetail)).toHaveText('48.8 kWh • 31,73 €');
    await expect(page.locator(SEL.resEvCost)).toHaveText('40,80 €');
    await expect(page.locator(SEL.gasLitersInline)).toHaveText('25.5 L');
    await expect(page.locator(SEL.resGasCost)).toHaveText('45,31 €');
    await expect(page.locator(SEL.costPer100KmBadge)).toHaveText('9,72 € / 100 km');
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('+4,50 €');
    await expect(page.locator(SEL.savingsPercentText)).toHaveText('-10% di spesa rispetto alla benzina');
    await expect(page.locator(SEL.savingsBox)).toHaveClass(/emerald-500/);

    // Roadbook tappa per tappa
    const timeline = page.locator(SEL.itineraryTimeline);
    await expect(timeline).toContainText('KM 0');
    await expect(timeline).toContainText('Carica Partenza: 100%');
    await expect(timeline).toContainText('SOSTA 1 • AL KM 181');
    await expect(timeline).toContainText('(mancano 239 km)');
    await expect(timeline).toContainText('Sosta: 34 min (65 kW)');
    await expect(timeline).toContainText('SOSTA 2 • AL KM 320');
    await expect(timeline).toContainText('(mancano 100 km)');
    await expect(timeline).toContainText('Sosta: 26 min (65 kW)');
    await expect(timeline).toContainText('Carica Ripartenza');
    await expect(timeline).toContainText('63%');
    await expect(timeline).toContainText('+48%');
    await expect(timeline).toContainText('18,25 €');
    await expect(timeline).toContainText('13,48 €');
    await expect(timeline).toContainText('Arrivo a destinazione in sicurezza.');
    await expect(timeline).toContainText('Batteria Arrivo: 16%');
    await expect(timeline).toContainText('6.9 kWh residui');

    expect(errori, 'nessun pageerror durante il calcolo').toEqual([]);
  });

  test('distanza ridotta: viaggio diretto senza soste', async ({ page }) => {
    const errori = await apriApp(page);

    await page.locator(SEL.distanceInput).fill('100');

    await expect(page.locator(SEL.resStopCount)).toHaveText('0');
    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('0 min');
    await expect(page.locator(SEL.driveDurationBadge)).toHaveText('Guida: 54 min');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 54 min');
    await expect(page.locator(SEL.rowHomeDetail)).toHaveText('20.3 kWh • 5,07 €');
    await expect(page.locator(SEL.rowPublicDetail)).toHaveText('0.0 kWh • 0,00 €');
    await expect(page.locator(SEL.resEvCost)).toHaveText('5,07 €');
    await expect(page.locator(SEL.gasLitersInline)).toHaveText('6.1 L');
    await expect(page.locator(SEL.resGasCost)).toHaveText('10,79 €');
    await expect(page.locator(SEL.costPer100KmBadge)).toHaveText('5,07 € / 100 km');
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('+5,72 €');
    await expect(page.locator(SEL.savingsPercentText)).toHaveText('-53% di spesa rispetto alla benzina');

    const timeline = page.locator(SEL.itineraryTimeline);
    await expect(timeline).toContainText('Arrivo diretto senza alcuna sosta!');
    await expect(timeline).toContainText('Batteria Arrivo: 53%');
    await expect(timeline).not.toContainText('SOSTA 1');

    expect(errori).toEqual([]);
  });

  test('slider distanza sincronizza input numerico e ricalcola', async ({ page }) => {
    const errori = await apriApp(page);

    await setRange(page, SEL.distanceSlider, 500);

    await expect(page.locator(SEL.distanceInput)).toHaveValue('500');
    await expect(page.locator(SEL.resStopCount)).toHaveText('3');
    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('1h 21m');
    await expect(page.locator(SEL.driveDurationBadge)).toHaveText('Guida: 4h 28m');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 5h 49m');
    await expect(page.locator(SEL.resEvCost)).toHaveText('51,25 €');
    await expect(page.locator(SEL.resGasCost)).toHaveText('53,94 €');
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('+2,69 €');
    await expect(page.locator(SEL.itineraryTimeline)).toContainText('SOSTA 3 • AL KM 458');

    expect(errori).toEqual([]);
  });

  test('percorso città riduce consumi, autonomia e soste', async ({ page }) => {
    const errori = await apriApp(page);

    await checkRadio(page, 'routeType', 'city');

    await expect(page.locator(SEL.resConsumption)).toHaveText('12.9');
    await expect(page.locator(SEL.resRealRange)).toHaveText('334');
    await expect(page.locator(SEL.resStopCount)).toHaveText('1');
    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('23 min');
    await expect(page.locator(SEL.driveDurationBadge)).toHaveText('Guida: 12h 00m');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 12h 23m');
    await expect(page.locator(SEL.resEvCost)).toHaveText('20,68 €');
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('+24,63 €');
    await expect(page.locator(SEL.costPer100KmBadge)).toHaveText('4,92 € / 100 km');

    expect(errori).toEqual([]);
  });

  test('temperatura fredda: badge, consumi e risparmio negativo', async ({ page }) => {
    const errori = await apriApp(page);

    await setRange(page, SEL.tempSlider, -5);

    await expect(page.locator(SEL.tempValueDisplay)).toHaveText('-5 °C');
    await expect(page.locator(SEL.tempBadge)).toHaveText('Freddo Intenso');
    await expect(page.locator(SEL.hvacEcoKw)).toHaveText('~0.9 kW');
    await expect(page.locator(SEL.hvacComfortKw)).toHaveText('~2.4 kW');
    await expect(page.locator(SEL.resConsumption)).toHaveText('25.4');
    await expect(page.locator(SEL.resRealRange)).toHaveText('170');
    await expect(page.locator(SEL.resStopCount)).toHaveText('3');
    await expect(page.locator(SEL.resEvCost)).toHaveText('54,63 €');
    // Con il freddo il costo EV supera la benzina: rami "negativi" del riepilogo
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('-9,33 €');
    await expect(page.locator(SEL.savingsPercentText)).toHaveText('Tariffa colonnina più cara della benzina');
    await expect(page.locator(SEL.savingsBox)).toHaveClass(/rose-500/);

    expect(errori).toEqual([]);
  });

  test('climatizzatore comfort aumenta i consumi rispetto a eco', async ({ page }) => {
    const errori = await apriApp(page);

    await checkRadio(page, 'hvacMode', 'comfort');

    await expect(page.locator(SEL.resConsumption)).toHaveText('20.4');
    await expect(page.locator(SEL.resRealRange)).toHaveText('212');
    await expect(page.locator(SEL.resEvCost)).toHaveText('41,14 €');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 4h 46m');

    // Tornando a eco i valori tornano quelli iniziali
    await checkRadio(page, 'hvacMode', 'eco');
    await expect(page.locator(SEL.resConsumption)).toHaveText('20.3');
    await expect(page.locator(SEL.resEvCost)).toHaveText('40,80 €');

    expect(errori).toEqual([]);
  });

  test('strategia manuale: target visibile, costi e ramo negativo', async ({ page }) => {
    const errori = await apriApp(page);

    const box = page.locator(SEL.customTargetBox);
    await expect(box).toHaveClass(/hidden/);

    await checkRadio(page, 'chargeStrategy', 'custom');
    await expect(box).not.toHaveClass(/hidden/);
    await expect(page.locator(SEL.customTargetDisplay)).toHaveText('85%');

    await setRange(page, SEL.customTargetSlider, 90);
    await expect(page.locator(SEL.customTargetDisplay)).toHaveText('90%');
    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('1h 26m');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 5h 11m');
    await expect(page.locator(SEL.resEvCost)).toHaveText('47,20 €');
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('-1,89 €');
    await expect(page.locator(SEL.savingsPercentText)).toHaveText('Tariffa colonnina più cara della benzina');
    await expect(page.locator(SEL.savingsBox)).toHaveClass(/rose-500/);
    await expect(page.locator(SEL.itineraryTimeline)).toContainText('Batteria Arrivo: 53%');

    // Tornando alla strategia 80% il box manuale si nasconde di nuovo
    await checkRadio(page, 'chargeStrategy', '80');
    await expect(box).toHaveClass(/hidden/);

    expect(errori).toEqual([]);
  });

  test('colonnina lenta aumenta i tempi di ricarica a parità di costi', async ({ page }) => {
    const errori = await apriApp(page);

    await page.locator(SEL.chargerPowerSelect).selectOption('22');

    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('4h 46m');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 8h 31m');
    // I costi non cambiano: cambia solo la durata delle soste
    await expect(page.locator(SEL.resEvCost)).toHaveText('40,80 €');
    await expect(page.locator(SEL.resStopCount)).toHaveText('2');
    // Il caricatore interno AC limita la potenza effettiva a 11 kW
    await expect(page.locator(SEL.itineraryTimeline)).toContainText('(11 kW)');

    expect(errori).toEqual([]);
  });

  test('carica di partenza ridotta aumenta il numero di soste', async ({ page }) => {
    const errori = await apriApp(page);

    await setRange(page, SEL.startSocSlider, 50);

    await expect(page.locator(SEL.startSocDisplay)).toHaveText('50%');
    await expect(page.locator(SEL.startKwhDisplay)).toHaveText('21.6 kWh');
    await expect(page.locator(SEL.resStopCount)).toHaveText('3');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 5h 12m');
    await expect(page.locator(SEL.itineraryTimeline)).toContainText('Carica Partenza: 50%');

    expect(errori).toEqual([]);
  });

  test('viaggio impossibile mostra l\'avviso di allerta', async ({ page }) => {
    const errori = await apriApp(page);

    // Parametri estremi: 2000 km con batteria piccola, consumo alto,
    // guida sport, carico pieno e gelo: le 15 soste massime non bastano.
    await page.locator(SEL.distanceInput).fill('2000');
    await page.locator(SEL.batteryCapacity).fill('20');
    await page.locator(SEL.baseConsumption).fill('30');
    await checkRadio(page, 'driveMode', 'sport');
    await checkRadio(page, 'loadMode', 'full');
    await setRange(page, SEL.tempSlider, -10);

    await expect(page.locator(SEL.impossibleTripAlert)).not.toHaveClass(/hidden/);
    await expect(page.locator(SEL.resConsumption)).toHaveText('63.3');
    await expect(page.locator(SEL.resRealRange)).toHaveText('32');
    await expect(page.locator(SEL.resStopCount)).toHaveText('15');
    await expect(page.locator(SEL.itineraryTimeline)).toContainText(/Batteria esaurita prima dell['’]arrivo!/);

    expect(errori).toEqual([]);
  });

  test('reset ripristina valori predefiniti, output e toast', async ({ page }) => {
    const errori = await apriApp(page);

    // Modifica molti controlli
    await page.locator(SEL.distanceInput).fill('500');
    await page.locator(SEL.batteryCapacity).fill('50');
    await page.locator(SEL.minStopSocInput).fill('25');
    await page.locator(SEL.chargerPowerSelect).selectOption('50');
    await setRange(page, SEL.startSocSlider, 60);
    await setRange(page, SEL.tempSlider, -5);
    await setRange(page, SEL.customTargetSlider, 95);
    await checkRadio(page, 'chargeStrategy', 'custom');
    await checkRadio(page, 'hvacMode', 'comfort');
    await checkRadio(page, 'routeType', 'mountain');
    await checkRadio(page, 'driveMode', 'sport');
    await checkRadio(page, 'loadMode', 'full');
    await page.locator(SEL.homePrice).fill('0.40');
    await page.locator(SEL.publicPrice).fill('0.90');
    await page.locator(SEL.gasPrice).fill('2.00');
    await page.locator(SEL.gasEfficiency).fill('12');
    await expect(page.locator(SEL.resConsumption)).not.toHaveText('20.3');

    await page.locator(SEL.btnReset).click();

    // Controlli ripristinati
    await expect(page.locator(SEL.distanceInput)).toHaveValue('420');
    await expect(page.locator(SEL.distanceSlider)).toHaveValue('420');
    await expect(page.locator(SEL.batteryCapacity)).toHaveValue('43.2');
    await expect(page.locator(SEL.baseConsumption)).toHaveValue('14.8');
    await expect(page.locator(SEL.startSocSlider)).toHaveValue('100');
    await expect(page.locator(SEL.minStopSocInput)).toHaveValue('15');
    await expect(page.locator(SEL.chargerPowerSelect)).toHaveValue('65');
    await expect(page.locator(SEL.customTargetSlider)).toHaveValue('85');
    await expect(page.locator(SEL.tempSlider)).toHaveValue('18');
    await expect(page.locator(SEL.homePrice)).toHaveValue('0.25');
    await expect(page.locator(SEL.publicPrice)).toHaveValue('0.65');
    await expect(page.locator(SEL.gasPrice)).toHaveValue('1.78');
    await expect(page.locator(SEL.gasEfficiency)).toHaveValue('16.5');
    await expect(page.locator('input[name="chargeStrategy"][value="optimal"]')).toBeChecked();
    await expect(page.locator('input[name="hvacMode"][value="eco"]')).toBeChecked();
    await expect(page.locator('input[name="routeType"][value="highway"]')).toBeChecked();
    await expect(page.locator('input[name="driveMode"][value="normal"]')).toBeChecked();
    await expect(page.locator('input[name="loadMode"][value="1"]')).toBeChecked();
    await expect(page.locator(SEL.customTargetBox)).toHaveClass(/hidden/);

    // Output tornati ai valori iniziali
    await expect(page.locator(SEL.resConsumption)).toHaveText('20.3');
    await expect(page.locator(SEL.resRealRange)).toHaveText('213');
    await expect(page.locator(SEL.resStopCount)).toHaveText('2');
    await expect(page.locator(SEL.resTotalChargeTime)).toHaveText('1h 00m');
    await expect(page.locator(SEL.totalTripDurationBadge)).toHaveText('Totale: 4h 45m');
    await expect(page.locator(SEL.resEvCost)).toHaveText('40,80 €');
    await expect(page.locator(SEL.resGasCost)).toHaveText('45,31 €');
    await expect(page.locator(SEL.resSavingsAmount)).toHaveText('+4,50 €');

    // Toast di conferma
    await expect(page.locator(SEL.toastMessage)).toHaveText('Parametri ripristinati.');
    await expect(page.locator(SEL.toast)).not.toHaveClass(/opacity-0/);

    expect(errori).toEqual([]);
  });

  test('copia piano viaggio: report negli appunti e toast', async ({ page }) => {
    const errori = await apriApp(page);

    // Stub di document.execCommand per catturare il testo "copiato"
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

    await page.locator(SEL.btnCopia).click();

    const copiato = await page.evaluate(() => window.__testoCopiato);
    expect(copiato, 'il report copiato non deve essere vuoto').toBeTruthy();
    expect(copiato).toContain('PIANO VIAGGIO BYD DOLPHIN SURF COMFORT (43.2 kWh)');
    expect(copiato).toContain('Distanza: 420 km | Percorso: Autostrada | Temp: 18°C');
    expect(copiato).toContain('Consumo stimato: 20.3 kWh/100km');
    expect(copiato).toContain('Sosta 1 al Km 181: arrivo 15% -> ripartenza 80% (34 min, 18,25 €)');
    expect(copiato).toContain('Sosta 2 al Km 320: arrivo 15% -> ripartenza 63% (26 min, 13,48 €)');
    expect(copiato).toContain('Arrivo previsto: 16%');
    expect(copiato).toContain('Costo Totale Elettrico: 40,80 € vs Benzina: 45,31 €');
    expect(copiato).toContain('Risparmio Netto: 4,50 €');

    await expect(page.locator(SEL.toastMessage)).toHaveText('Piano di ricarica copiato negli appunti!');
    await expect(page.locator(SEL.toast)).not.toHaveClass(/opacity-0/);

    expect(errori).toEqual([]);
  });

  test('modale scheda BYD si apre e si chiude', async ({ page }) => {
    const errori = await apriApp(page);

    const modale = page.locator(SEL.specsModal);
    await expect(modale).toHaveClass(/hidden/);

    await page.locator(SEL.btnScheda).click();
    await expect(modale).not.toHaveClass(/hidden/);
    await expect(modale).toHaveClass(/flex/);
    await expect(modale).toContainText('BYD Dolphin Surf Comfort');
    await expect(modale).toContainText('43.2 kWh BYD Blade (LFP)');

    await page.locator('#specsModal button:has-text("Chiudi Scheda")').click();
    await expect(modale).toHaveClass(/hidden/);

    expect(errori).toEqual([]);
  });
});
