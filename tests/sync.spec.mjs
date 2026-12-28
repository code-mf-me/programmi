import { expect, test } from '@playwright/test';
import { currentPath, programs } from './config.mjs';

const widget = page => page.locator('[data-airtable-widget]');
const badge = page => page.locator('[data-airtable-status]');
const button = page => page.locator('[data-airtable-button]');

test('la pagina di sincronizzazione spiega il servizio e salva la configurazione', async ({ page }) => {
  await page.goto('/programmi/sincronizzazione.html');
  await expect(page).toHaveTitle(/Sincronizzazione cloud/);
  for (const heading of ['Cosa serve', 'Cosa si guadagna', 'Privacy', 'Come disconnettere']) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
  await page.getByLabel('ID base Airtable').fill('appTestBase123');
  await page.getByLabel(/Client ID integrazione/).fill('test-client-id');
  await page.getByRole('button', { name: 'Salva configurazione' }).click();
  await expect(page.locator('#saved-msg')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('airtable_base_id'))).toBe('appTestBase123');
  expect(await page.evaluate(() => localStorage.getItem('airtable_client_id'))).toBe('test-client-id');
});

for (const program of programs) {
  test(`il modulo di sincronizzazione è attivo in ${program.slug}`, async ({ page }) => {
    await page.goto(currentPath(program.slug));
    await expect(widget(page)).toBeVisible();
    await expect(badge(page)).toHaveText('Online — non connesso');
    await expect(button(page)).toHaveText('Connetti con Google');
    expect(await page.evaluate(() => Boolean(window.AirtableSync))).toBe(true);
    expect(await page.evaluate(() => window.AirtableSync.isConnected())).toBe(false);
    expect(await page.evaluate(() => window.AirtableSync.status())).toBe('disconnected');
  });
}

test('il widget segue lo stato offline del browser', async ({ page }) => {
  await page.goto(currentPath('bolletta-eni'));
  await expect(badge(page)).toHaveText('Online — non connesso');
  await page.context().setOffline(true);
  await expect(badge(page)).toHaveText('Offline — salvataggio solo locale');
});

test('il salvataggio locale senza connessione resta in coda di sincronizzazione', async ({ page }) => {
  await page.goto(currentPath('finanziamento-rata'));
  await expect(widget(page)).toBeVisible();
  await page.evaluate(() => window.AirtableSync.onLocalSave());
  expect(await page.evaluate(() => localStorage.getItem('airtable_pending_sync'))).toContain('finanziamento-rata');
});

test('la pagina di callback senza codice mostra un errore chiaro', async ({ page }) => {
  await page.goto('/programmi/airtable-callback.html');
  await expect(page.locator('#message')).toHaveText('Nessun codice di autorizzazione ricevuto.');
});
